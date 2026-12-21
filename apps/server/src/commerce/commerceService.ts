import crypto from "node:crypto";
import type { OrderStatus, Prisma } from "@prisma/client";
import {
  calculateDeliveryFeePaise,
  calculateSimulatedEta,
  haversineDistanceKm,
  paiseToRupees,
  rupeesToPaise,
  type DietType,
  type SpiceLevel,
} from "@twiggy/shared";
import { prisma } from "../db/prisma.js";
import { env } from "../config/env.js";
import {
  detectPromptInjection,
  sanitizeUntrustedCatalogueText,
  validateDishForUser,
} from "../safety/guardrails.js";
import { AppError, SafetyViolationError } from "../utils/errors.js";
import {
  isOrderCancellable,
  isValidOrderTransition,
  syncOrderProgress,
} from "../simulation/orderLifecycle.js";
import { orderEventBus } from "../events/eventBus.js";

function resolveEffectiveDiet(
  profileDiet: DietType,
  requestedDiet?: DietType,
): DietType {
  if (!requestedDiet) return profileDiet;
  if (profileDiet === "jain") return "jain";
  if (profileDiet === "veg") {
    return requestedDiet === "jain" ? "jain" : "veg";
  }
  if (profileDiet === "eggetarian") {
    if (requestedDiet === "jain" || requestedDiet === "veg") {
      return requestedDiet;
    }
    return "eggetarian";
  }
  return requestedDiet;
}

function mergeAllergens(
  profileAllergens: string[],
  requestedAllergens?: string[],
): string[] {
  const set = new Set<string>();
  for (const a of profileAllergens) {
    const t = a.trim().toLowerCase();
    if (t) set.add(t);
  }
  for (const a of requestedAllergens ?? []) {
    const t = a.trim().toLowerCase();
    if (t) set.add(t);
  }
  return Array.from(set);
}

function computeCartFingerprint(params: {
  userId: string;
  cartId: string;
  cartVersion: number;
  restaurantId: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  items: Array<{ dishId: string; quantity: number; unitPrice: number }>;
}): string {
  const sortedItems = [...params.items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((i) => `${i.dishId}:${i.quantity}:${i.unitPrice}`)
    .join("|");

  const payload = [
    params.userId,
    params.cartId,
    params.cartVersion,
    params.restaurantId,
    params.subtotal,
    params.deliveryFee,
    params.total,
    sortedItems,
  ].join("::");

  return crypto.createHash("sha256").update(payload).digest("hex");
}

async function getUserProfileOrThrow(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user || !user.profile) {
    throw new AppError(404, "USER_NOT_FOUND", "Authenticated user profile not found.");
  }
  return {
    user,
    profile: {
      diet: user.profile.diet as DietType,
      allergens: user.profile.allergens,
      city: user.profile.city,
      address: user.profile.address,
      latitude: user.profile.latitude,
      longitude: user.profile.longitude,
      defaultBudget: user.profile.defaultBudget,
    },
  };
}

export async function searchRestaurantsForUser(
  userId: string,
  input: {
    city?: string;
    cuisine?: string;
    diet?: DietType;
    allergens?: string[];
    max_price?: number;
    min_rating?: number;
    max_eta_minutes?: number;
    spice_level?: SpiceLevel;
    search_query?: string;
    only_open?: boolean;
    limit?: number;
  },
) {
  const { profile } = await getUserProfileOrThrow(userId);
  const effectiveDiet = resolveEffectiveDiet(profile.diet, input.diet);
  const effectiveAllergens = mergeAllergens(profile.allergens, input.allergens);
  const targetCity =
    input.city && input.city.toLowerCase() !== "all"
      ? input.city
      : profile.city;
  const maxPricePaise =
    input.max_price !== undefined ? rupeesToPaise(input.max_price) : undefined;
  const onlyOpen = input.only_open ?? true;
  const limit = input.limit ?? 15;

  const where: Prisma.RestaurantWhereInput = {};
  if (targetCity && targetCity.toLowerCase() !== "all") {
    where.city = { equals: targetCity, mode: "insensitive" };
  }
  if (input.cuisine) {
    where.cuisine = { contains: input.cuisine, mode: "insensitive" };
  }
  if (input.min_rating !== undefined) {
    where.rating = { gte: input.min_rating };
  }
  if (onlyOpen) {
    where.isOpen = true;
  }

  const restaurants = await prisma.restaurant.findMany({
    where,
    include: {
      dishes: {
        where: { isAvailable: true },
        orderBy: { price: "asc" },
      },
    },
    orderBy: [{ rating: "desc" }, { name: "asc" }],
  });

  const q = input.search_query?.trim().toLowerCase();
  const results = [];

  for (const r of restaurants) {
    const restTextMatch =
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.cuisine.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q);

    const eligibleDishes = r.dishes.filter((dish) => {
      const safety = validateDishForUser(dish, {
        diet: effectiveDiet,
        allergens: effectiveAllergens,
      });
      if (!safety.safe) return false;
      if (maxPricePaise !== undefined && dish.price > maxPricePaise) return false;
      if (input.spice_level && dish.spiceLevel !== input.spice_level) {
        // Allow extra_spicy when user asks for spicy
        if (!(input.spice_level === "spicy" && dish.spiceLevel === "extra_spicy")) {
          return false;
        }
      }
      if (q && !restTextMatch) {
        const dishMatch =
          dish.name.toLowerCase().includes(q) ||
          dish.description.toLowerCase().includes(q) ||
          dish.category.toLowerCase().includes(q);
        if (!dishMatch) return false;
      }
      return true;
    });

    if (eligibleDishes.length === 0) continue;

    const minPrep = eligibleDishes.reduce((acc, d) => {
      const p = d.preparationMinutes ?? 20;
      return Math.min(acc, p);
    }, 60);

    const eta = calculateSimulatedEta({
      preparationMinutes: minPrep,
      userLat: profile.latitude,
      userLon: profile.longitude,
      restaurantLat: r.latitude,
      restaurantLon: r.longitude,
    });

    if (
      input.max_eta_minutes !== undefined &&
      eta.totalMinutes > input.max_eta_minutes
    ) {
      continue;
    }

    const injectionCheck = detectPromptInjection(r.description);

    results.push({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      rating: r.rating,
      isOpen: r.isOpen,
      description: sanitizeUntrustedCatalogueText(r.description),
      untrustedInjectionFiltered: injectionCheck.detected,
      estimatedEtaMinutes: eta.totalMinutes,
      etaDetails: eta,
      matchingDishCount: eligibleDishes.length,
      matchingDishes: eligibleDishes.slice(0, 6).map((d) => ({
        id: d.id,
        name: d.name,
        description: sanitizeUntrustedCatalogueText(d.description),
        pricePaise: d.price,
        priceRupees: paiseToRupees(d.price),
        spiceLevel: d.spiceLevel,
        isVegetarian: d.isVegetarian,
        isJainFriendly: d.isJainFriendly,
        containsEgg: d.containsEgg,
        allergens: d.allergens,
        preparationMinutes: d.preparationMinutes,
      })),
    });
  }

  results.sort((a, b) => {
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.estimatedEtaMinutes - b.estimatedEtaMinutes;
  });

  return {
    appliedSafetyFilters: {
      diet: effectiveDiet,
      allergens: effectiveAllergens,
      city: targetCity,
      maxPriceRupees: input.max_price ?? null,
      maxEtaMinutes: input.max_eta_minutes ?? null,
    },
    etaDisclaimer:
      "Delivery ETAs are deterministic simulations (preparation time + Haversine travel at 18 km/h + 4 min handoff), not live courier estimates.",
    totalMatches: results.length,
    restaurants: results.slice(0, limit),
  };
}

export async function getMenuForUser(
  userId: string,
  input: {
    restaurant_id: string;
    diet?: DietType;
    allergens?: string[];
    max_price?: number;
    spice_level?: SpiceLevel;
    only_available?: boolean;
    search_query?: string;
  },
) {
  const { profile } = await getUserProfileOrThrow(userId);
  const effectiveDiet = resolveEffectiveDiet(profile.diet, input.diet);
  const effectiveAllergens = mergeAllergens(profile.allergens, input.allergens);
  const maxPricePaise =
    input.max_price !== undefined ? rupeesToPaise(input.max_price) : undefined;
  const onlyAvailable = input.only_available ?? true;

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: input.restaurant_id },
    include: { dishes: { orderBy: [{ category: "asc" }, { price: "asc" }] } },
  });

  if (!restaurant) {
    throw new AppError(
      404,
      "RESTAURANT_NOT_FOUND",
      `Restaurant "${input.restaurant_id}" was not found.`,
    );
  }

  const q = input.search_query?.trim().toLowerCase();
  const dishes = [];

  for (const dish of restaurant.dishes) {
    if (onlyAvailable && !dish.isAvailable) continue;
    if (maxPricePaise !== undefined && dish.price > maxPricePaise) continue;
    if (input.spice_level && dish.spiceLevel !== input.spice_level) {
      if (!(input.spice_level === "spicy" && dish.spiceLevel === "extra_spicy")) {
        continue;
      }
    }
    if (
      q &&
      !dish.name.toLowerCase().includes(q) &&
      !dish.description.toLowerCase().includes(q)
    ) {
      continue;
    }

    const safety = validateDishForUser(dish, {
      diet: effectiveDiet,
      allergens: effectiveAllergens,
    });

    const eta = calculateSimulatedEta({
      preparationMinutes: dish.preparationMinutes,
      userLat: profile.latitude,
      userLon: profile.longitude,
      restaurantLat: restaurant.latitude,
      restaurantLon: restaurant.longitude,
    });

    dishes.push({
      id: dish.id,
      restaurantId: dish.restaurantId,
      name: dish.name,
      description: sanitizeUntrustedCatalogueText(dish.description),
      category: dish.category,
      pricePaise: dish.price,
      priceRupees: paiseToRupees(dish.price),
      isVegetarian: dish.isVegetarian,
      isJainFriendly: dish.isJainFriendly,
      containsEgg: dish.containsEgg,
      spiceLevel: dish.spiceLevel,
      allergens: dish.allergens,
      allergenVerified: dish.allergenVerified,
      preparationMinutes: dish.preparationMinutes,
      estimatedEtaMinutes: eta.totalMinutes,
      isAvailable: dish.isAvailable,
      isEligibleForUser: safety.safe && restaurant.isOpen,
      ineligibilityReasons: !restaurant.isOpen
        ? ["Restaurant is currently closed.", ...safety.reasons]
        : safety.reasons,
    });
  }

  const baseEta = calculateSimulatedEta({
    preparationMinutes: 15,
    userLat: profile.latitude,
    userLon: profile.longitude,
    restaurantLat: restaurant.latitude,
    restaurantLon: restaurant.longitude,
  });

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      rating: restaurant.rating,
      isOpen: restaurant.isOpen,
      description: sanitizeUntrustedCatalogueText(restaurant.description),
      estimatedBaseEtaMinutes: baseEta.totalMinutes,
    },
    appliedSafetyFilters: {
      diet: effectiveDiet,
      allergens: effectiveAllergens,
    },
    dishes,
  };
}

export async function viewCartForUser(userId: string) {
  const { profile } = await getUserProfileOrThrow(userId);
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      restaurant: true,
      items: {
        include: { dish: true },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    return {
      cartId: cart?.id ?? null,
      version: cart?.version ?? 0,
      restaurant: null,
      items: [],
      subtotalPaise: 0,
      subtotalRupees: 0,
      deliveryFeePaise: 0,
      deliveryFeeRupees: 0,
      totalPaise: 0,
      totalRupees: 0,
      estimatedEtaMinutes: null,
      etaDetails: null,
      requiresHighValueConfirmation: false,
      warnings: [],
      isOrderable: false,
    };
  }

  const warnings: string[] = [];
  let isOrderable = true;

  if (!cart.restaurant || !cart.restaurant.isOpen) {
    isOrderable = false;
    warnings.push("Selected restaurant is currently closed.");
  }

  let subtotalPaise = 0;
  let maxPrep = 10;

  const items = cart.items.map((item) => {
    const liveUnitPrice = item.dish.price;
    const lineTotalPaise = liveUnitPrice * item.quantity;
    subtotalPaise += lineTotalPaise;
    maxPrep = Math.max(maxPrep, item.dish.preparationMinutes ?? 20);

    const safety = validateDishForUser(item.dish, {
      diet: profile.diet,
      allergens: profile.allergens,
    });
    if (!safety.safe) {
      isOrderable = false;
      warnings.push(...safety.reasons);
    }

    return {
      cartItemId: item.id,
      dishId: item.dishId,
      name: item.dish.name,
      quantity: item.quantity,
      unitPricePaise: liveUnitPrice,
      unitPriceRupees: paiseToRupees(liveUnitPrice),
      lineTotalPaise,
      lineTotalRupees: paiseToRupees(lineTotalPaise),
      spiceLevel: item.dish.spiceLevel,
      isAvailable: item.dish.isAvailable,
      safetyValid: safety.safe,
      safetyReasons: safety.reasons,
    };
  });

  const distanceKm =
    cart.restaurant?.latitude != null && cart.restaurant?.longitude != null
      ? haversineDistanceKm(
          profile.latitude,
          profile.longitude,
          cart.restaurant.latitude,
          cart.restaurant.longitude,
        )
      : null;

  const deliveryFeePaise = calculateDeliveryFeePaise(subtotalPaise, distanceKm);
  const totalPaise = subtotalPaise + deliveryFeePaise;
  const eta = calculateSimulatedEta({
    preparationMinutes: maxPrep,
    userLat: profile.latitude,
    userLon: profile.longitude,
    restaurantLat: cart.restaurant?.latitude,
    restaurantLon: cart.restaurant?.longitude,
  });

  if (totalPaise > profile.defaultBudget) {
    warnings.push(
      `Cart total (₹${paiseToRupees(totalPaise)}) exceeds your profile default budget (₹${paiseToRupees(profile.defaultBudget)}).`,
    );
  }
  if (totalPaise > env.highValueThresholdPaise) {
    warnings.push(
      `Order total exceeds ₹${paiseToRupees(env.highValueThresholdPaise)}; explicit high-value confirmation is required.`,
    );
  }

  return {
    cartId: cart.id,
    version: cart.version,
    restaurant: cart.restaurant
      ? {
          id: cart.restaurant.id,
          name: cart.restaurant.name,
          city: cart.restaurant.city,
          isOpen: cart.restaurant.isOpen,
        }
      : null,
    items,
    subtotalPaise,
    subtotalRupees: paiseToRupees(subtotalPaise),
    deliveryFeePaise,
    deliveryFeeRupees: paiseToRupees(deliveryFeePaise),
    totalPaise,
    totalRupees: paiseToRupees(totalPaise),
    estimatedEtaMinutes: eta.totalMinutes,
    etaDetails: eta,
    requiresHighValueConfirmation: totalPaise > env.highValueThresholdPaise,
    warnings: Array.from(new Set(warnings)),
    isOrderable,
  };
}

export async function addToCartForUser(
  userId: string,
  input: {
    restaurant_id: string;
    dish_id: string;
    quantity?: number;
    replace_different_restaurant?: boolean;
  },
) {
  const quantity = input.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new AppError(
      400,
      "INVALID_QUANTITY",
      "Quantity must be an integer between 1 and 20.",
    );
  }

  const { profile } = await getUserProfileOrThrow(userId);
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: input.restaurant_id },
  });
  if (!restaurant) {
    throw new AppError(
      404,
      "RESTAURANT_NOT_FOUND",
      `Restaurant "${input.restaurant_id}" was not found.`,
    );
  }
  if (!restaurant.isOpen) {
    throw new SafetyViolationError(
      `Restaurant "${restaurant.name}" is currently closed and cannot accept orders.`,
    );
  }

  const dish = await prisma.dish.findUnique({
    where: { id: input.dish_id },
  });
  if (!dish || dish.restaurantId !== restaurant.id) {
    throw new AppError(
      404,
      "DISH_NOT_FOUND",
      `Dish "${input.dish_id}" was not found at restaurant "${restaurant.name}".`,
    );
  }
  if (!dish.isAvailable) {
    throw new SafetyViolationError(
      `Dish "${dish.name}" is currently unavailable.`,
    );
  }

  // Mandatory deterministic dietary & allergen guardrails
  const safety = validateDishForUser(dish, {
    diet: profile.diet,
    allergens: profile.allergens,
  });
  if (!safety.safe) {
    throw new SafetyViolationError(safety.reasons.join(" "), {
      dishId: dish.id,
      reasons: safety.reasons,
      matchedAllergens: safety.matchedAllergens,
    });
  }

  await prisma.$transaction(async (tx) => {
    let cart = await tx.cart.findFirst({
      where: { userId, status: "ACTIVE" },
      include: { items: true, restaurant: true },
    });

    if (!cart) {
      cart = await tx.cart.create({
        data: {
          userId,
          restaurantId: restaurant.id,
          version: 1,
          status: "ACTIVE",
        },
        include: { items: true, restaurant: true },
      });
    } else if (
      cart.restaurantId &&
      cart.restaurantId !== restaurant.id &&
      cart.items.length > 0
    ) {
      if (!input.replace_different_restaurant) {
        throw new AppError(
          409,
          "CART_RESTAURANT_CONFLICT",
          `Your cart already contains items from "${cart.restaurant?.name ?? cart.restaurantId}". Pass replace_different_restaurant=true or clear the cart first.`,
        );
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    }

    const existing = await tx.cartItem.findUnique({
      where: { cartId_dishId: { cartId: cart.id, dishId: dish.id } },
    });

    const newQuantity = existing
      ? Math.min(20, existing.quantity + quantity)
      : quantity;

    if (existing) {
      await tx.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQuantity, unitPrice: dish.price },
      });
    } else {
      await tx.cartItem.create({
        data: {
          cartId: cart.id,
          dishId: dish.id,
          quantity: newQuantity,
          unitPrice: dish.price,
        },
      });
    }

    await tx.cart.update({
      where: { id: cart.id },
      data: {
        restaurantId: restaurant.id,
        version: { increment: 1 },
      },
    });
  });

  return viewCartForUser(userId);
}

export async function updateCartItemQuantityForUser(
  userId: string,
  dishId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) {
    throw new AppError(
      400,
      "INVALID_QUANTITY",
      "Quantity must be an integer between 0 and 20.",
    );
  }

  await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findFirst({
      where: { userId, status: "ACTIVE" },
      include: { items: true },
    });
    if (!cart) {
      throw new AppError(404, "CART_NOT_FOUND", "No active cart found.");
    }
    const item = cart.items.find((i) => i.dishId === dishId);
    if (!item) {
      throw new AppError(
        404,
        "CART_ITEM_NOT_FOUND",
        `Dish "${dishId}" is not in your cart.`,
      );
    }

    if (quantity === 0) {
      await tx.cartItem.delete({ where: { id: item.id } });
    } else {
      const dish = await tx.dish.findUnique({ where: { id: dishId } });
      await tx.cartItem.update({
        where: { id: item.id },
        data: { quantity, unitPrice: dish?.price ?? item.unitPrice },
      });
    }

    const remainingCount = await tx.cartItem.count({
      where: { cartId: cart.id },
    });

    await tx.cart.update({
      where: { id: cart.id },
      data: {
        restaurantId: remainingCount === 0 ? null : cart.restaurantId,
        version: { increment: 1 },
      },
    });
  });

  return viewCartForUser(userId);
}

export async function clearCartForUser(userId: string) {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
  });
  if (cart) {
    await prisma.$transaction([
      prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
      prisma.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null, version: { increment: 1 } },
      }),
    ]);
  }
  return viewCartForUser(userId);
}

export async function previewOrderForUser(
  userId: string,
  input: {
    cart_id?: string;
    max_budget_rupees?: number;
    high_value_confirmed?: boolean;
  } = {},
) {
  const { profile } = await getUserProfileOrThrow(userId);
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      restaurant: true,
      items: { include: { dish: true }, orderBy: { id: "asc" } },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new AppError(
      400,
      "EMPTY_CART",
      "Your cart is empty. Add at least one dish before previewing an order.",
    );
  }
  if (input.cart_id && cart.id !== input.cart_id) {
    throw new AppError(
      403,
      "CART_OWNERSHIP_MISMATCH",
      "Provided cart_id does not match your active cart.",
    );
  }
  if (!cart.restaurant || !cart.restaurant.isOpen) {
    throw new SafetyViolationError(
      `Restaurant "${cart.restaurant?.name ?? "Unknown"}" is closed and cannot accept orders.`,
    );
  }

  let subtotalPaise = 0;
  let maxPrep = 10;
  const validatedItems: Array<{
    dishId: string;
    name: string;
    quantity: number;
    unitPrice: number;
  }> = [];

  for (const item of cart.items) {
    const safety = validateDishForUser(item.dish, {
      diet: profile.diet,
      allergens: profile.allergens,
    });
    if (!safety.safe) {
      throw new SafetyViolationError(safety.reasons.join(" "), {
        dishId: item.dishId,
        reasons: safety.reasons,
      });
    }
    const unitPrice = item.dish.price;
    subtotalPaise += unitPrice * item.quantity;
    maxPrep = Math.max(maxPrep, item.dish.preparationMinutes ?? 20);
    validatedItems.push({
      dishId: item.dishId,
      name: item.dish.name,
      quantity: item.quantity,
      unitPrice,
    });
  }

  const distanceKm =
    cart.restaurant.latitude != null && cart.restaurant.longitude != null
      ? haversineDistanceKm(
          profile.latitude,
          profile.longitude,
          cart.restaurant.latitude,
          cart.restaurant.longitude,
        )
      : null;

  const deliveryFeePaise = calculateDeliveryFeePaise(subtotalPaise, distanceKm);
  const totalPaise = subtotalPaise + deliveryFeePaise;
  const eta = calculateSimulatedEta({
    preparationMinutes: maxPrep,
    userLat: profile.latitude,
    userLon: profile.longitude,
    restaurantLat: cart.restaurant.latitude,
    restaurantLon: cart.restaurant.longitude,
  });

  if (input.max_budget_rupees !== undefined) {
    const maxBudgetPaise = rupeesToPaise(input.max_budget_rupees);
    if (totalPaise > maxBudgetPaise) {
      throw new SafetyViolationError(
        `Order total ₹${paiseToRupees(totalPaise)} exceeds the hard maximum budget of ₹${input.max_budget_rupees}.`,
        { totalRupees: paiseToRupees(totalPaise), maxBudgetRupees: input.max_budget_rupees },
      );
    }
  }

  const warnings: string[] = [];
  if (totalPaise > profile.defaultBudget) {
    warnings.push(
      `Order total ₹${paiseToRupees(totalPaise)} exceeds your default profile budget of ₹${paiseToRupees(profile.defaultBudget)}.`,
    );
  }
  const requiresHighValueConfirmation =
    totalPaise > env.highValueThresholdPaise;
  if (requiresHighValueConfirmation && !input.high_value_confirmed) {
    warnings.push(
      `High-value order (> ₹${paiseToRupees(env.highValueThresholdPaise)}): explicit high-value confirmation is required before placing this order.`,
    );
  }

  const confirmationId = `conf_${crypto.randomBytes(24).toString("base64url")}`;
  const expiresAt = new Date(
    Date.now() + env.orderConfirmationTtlSeconds * 1000,
  );
  const cartFingerprint = computeCartFingerprint({
    userId,
    cartId: cart.id,
    cartVersion: cart.version,
    restaurantId: cart.restaurant.id,
    subtotal: subtotalPaise,
    deliveryFee: deliveryFeePaise,
    total: totalPaise,
    items: validatedItems.map((i) => ({
      dishId: i.dishId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    })),
  });

  await prisma.orderConfirmation.create({
    data: {
      id: confirmationId,
      userId,
      cartId: cart.id,
      cartVersion: cart.version,
      cartFingerprint,
      confirmedTotal: totalPaise,
      highValueConfirmed: Boolean(input.high_value_confirmed),
      expiresAt,
    },
  });

  return {
    confirmation_id: confirmationId,
    expires_at: expiresAt.toISOString(),
    cartId: cart.id,
    cartVersion: cart.version,
    restaurant: {
      id: cart.restaurant.id,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      isOpen: cart.restaurant.isOpen,
    },
    deliveryAddress: profile.address,
    items: validatedItems.map((i) => ({
      dishId: i.dishId,
      name: i.name,
      quantity: i.quantity,
      unitPricePaise: i.unitPrice,
      unitPriceRupees: paiseToRupees(i.unitPrice),
      lineTotalPaise: i.unitPrice * i.quantity,
      lineTotalRupees: paiseToRupees(i.unitPrice * i.quantity),
    })),
    subtotalPaise,
    subtotalRupees: paiseToRupees(subtotalPaise),
    deliveryFeePaise,
    deliveryFeeRupees: paiseToRupees(deliveryFeePaise),
    totalPaise,
    totalRupees: paiseToRupees(totalPaise),
    estimatedEtaMinutes: eta.totalMinutes,
    etaDetails: eta,
    dietaryValidationPassed: true,
    allergenValidationPassed: true,
    requiresHighValueConfirmation,
    highValueConfirmed: Boolean(input.high_value_confirmed),
    warnings,
  };
}

export async function placeOrderForUser(
  userId: string,
  input: {
    confirmation_id: string;
    high_value_confirmed?: boolean;
    idempotency_key?: string;
  },
) {
  if (!input.confirmation_id || input.confirmation_id.trim().length < 16) {
    throw new AppError(
      400,
      "CONFIRMATION_REQUIRED",
      "A valid confirmation_id from preview_order is required before placing an order.",
    );
  }

  if (input.idempotency_key) {
    const existingOrder = await prisma.order.findFirst({
      where: { idempotencyKey: input.idempotency_key, userId },
      include: {
        items: { include: { dish: true } },
        restaurant: true,
        statusEvents: { orderBy: { occurredAt: "asc" } },
      },
    });
    if (existingOrder) {
      return formatOrderResponse(existingOrder);
    }
  }

  const now = new Date();
  const createdOrder = await prisma.$transaction(async (tx) => {
    const confirmation = await tx.orderConfirmation.findUnique({
      where: { id: input.confirmation_id },
    });

    if (!confirmation) {
      throw new AppError(
        400,
        "INVALID_CONFIRMATION",
        "Invalid confirmation_id. Please run preview_order first.",
      );
    }
    if (confirmation.userId !== userId) {
      throw new AppError(
        403,
        "CONFIRMATION_FORBIDDEN",
        "Confirmation token does not belong to the authenticated user.",
      );
    }
    if (confirmation.consumedAt !== null) {
      throw new AppError(
        409,
        "CONFIRMATION_REPLAY",
        "This confirmation_id has already been used. Preview the order again to obtain a new confirmation.",
      );
    }
    if (confirmation.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        "CONFIRMATION_EXPIRED",
        "Confirmation has expired. Please preview the order again.",
      );
    }

    // Atomic conditional consume prevents concurrent double-placement
    const claim = await tx.orderConfirmation.updateMany({
      where: {
        id: confirmation.id,
        userId,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });
    if (claim.count !== 1) {
      throw new AppError(
        409,
        "CONFIRMATION_REPLAY",
        "Confirmation could not be claimed (already consumed or expired).",
      );
    }

    const user = await tx.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!user?.profile) {
      throw new AppError(404, "USER_NOT_FOUND", "User profile not found.");
    }

    const cart = await tx.cart.findUnique({
      where: { id: confirmation.cartId },
      include: {
        restaurant: true,
        items: { include: { dish: true }, orderBy: { id: "asc" } },
      },
    });

    if (!cart || cart.userId !== userId || cart.status !== "ACTIVE") {
      throw new AppError(
        409,
        "CART_NOT_ACTIVE",
        "Associated cart is no longer active.",
      );
    }
    if (cart.version !== confirmation.cartVersion) {
      throw new AppError(
        409,
        "CART_MODIFIED",
        "Cart was modified after preview_order. Please preview the order again.",
      );
    }
    if (cart.items.length === 0 || !cart.restaurant) {
      throw new AppError(400, "EMPTY_CART", "Cannot place an order with an empty cart.");
    }
    if (!cart.restaurant.isOpen) {
      throw new SafetyViolationError(
        `Restaurant "${cart.restaurant.name}" is closed and cannot accept orders.`,
      );
    }

    let subtotalPaise = 0;
    let maxPrep = 10;
    const itemsSnapshot: Array<{ dishId: string; quantity: number; unitPrice: number }> = [];

    for (const item of cart.items) {
      const safety = validateDishForUser(item.dish, {
        diet: user.profile.diet as DietType,
        allergens: user.profile.allergens,
      });
      if (!safety.safe) {
        throw new SafetyViolationError(safety.reasons.join(" "));
      }
      const unitPrice = item.dish.price;
      subtotalPaise += unitPrice * item.quantity;
      maxPrep = Math.max(maxPrep, item.dish.preparationMinutes ?? 20);
      itemsSnapshot.push({
        dishId: item.dishId,
        quantity: item.quantity,
        unitPrice,
      });
    }

    const distanceKm =
      cart.restaurant.latitude != null && cart.restaurant.longitude != null
        ? haversineDistanceKm(
            user.profile.latitude,
            user.profile.longitude,
            cart.restaurant.latitude,
            cart.restaurant.longitude,
          )
        : null;

    const deliveryFeePaise = calculateDeliveryFeePaise(subtotalPaise, distanceKm);
    const totalPaise = subtotalPaise + deliveryFeePaise;

    const liveFingerprint = computeCartFingerprint({
      userId,
      cartId: cart.id,
      cartVersion: cart.version,
      restaurantId: cart.restaurant.id,
      subtotal: subtotalPaise,
      deliveryFee: deliveryFeePaise,
      total: totalPaise,
      items: itemsSnapshot,
    });

    if (
      liveFingerprint !== confirmation.cartFingerprint ||
      totalPaise !== confirmation.confirmedTotal
    ) {
      throw new AppError(
        409,
        "PRICE_OR_CART_CHANGED",
        "Cart contents or item prices changed after confirmation preview. Please preview again.",
      );
    }

    if (
      totalPaise > env.highValueThresholdPaise &&
      !(confirmation.highValueConfirmed || input.high_value_confirmed)
    ) {
      throw new AppError(
        428,
        "HIGH_VALUE_CONFIRMATION_REQUIRED",
        `Order total ₹${paiseToRupees(totalPaise)} exceeds ₹${paiseToRupees(env.highValueThresholdPaise)} and requires explicit high-value confirmation.`,
      );
    }

    const eta = calculateSimulatedEta({
      preparationMinutes: maxPrep,
      userLat: user.profile.latitude,
      userLon: user.profile.longitude,
      restaurantLat: cart.restaurant.latitude,
      restaurantLon: cart.restaurant.longitude,
    });

    const order = await tx.order.create({
      data: {
        userId,
        restaurantId: cart.restaurant.id,
        status: "PLACED",
        subtotal: subtotalPaise,
        deliveryFee: deliveryFeePaise,
        total: totalPaise,
        deliveryAddress: user.profile.address,
        estimatedMinutes: eta.totalMinutes,
        idempotencyKey: input.idempotency_key ?? null,
        placedAt: now,
        items: {
          create: itemsSnapshot,
        },
        statusEvents: {
          create: {
            previousStatus: null,
            nextStatus: "PLACED",
            occurredAt: now,
          },
        },
      },
      include: {
        items: { include: { dish: true } },
        restaurant: true,
        statusEvents: { orderBy: { occurredAt: "asc" } },
      },
    });

    await tx.cart.update({
      where: { id: cart.id },
      data: { status: "CHECKED_OUT", version: { increment: 1 } },
    });

    for (const item of itemsSnapshot) {
      await tx.orderHistory.upsert({
        where: { userId_dishId: { userId, dishId: item.dishId } },
        update: {
          frequency: { increment: 1 },
          lastOrderedAt: now,
        },
        create: {
          userId,
          restaurantId: cart.restaurant.id,
          dishId: item.dishId,
          frequency: 1,
          lastOrderedAt: now,
        },
      });
    }

    return order;
  });

  orderEventBus.emitOrderUpdate({
    orderId: createdOrder.id,
    userId,
    status: createdOrder.status,
    previousStatus: null,
    occurredAt: createdOrder.placedAt.toISOString(),
  });

  return formatOrderResponse(createdOrder);
}

export async function trackOrderForUser(userId: string, orderId: string) {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) {
    throw new AppError(404, "ORDER_NOT_FOUND", `Order "${orderId}" was not found.`);
  }
  if (existing.userId !== userId) {
    throw new AppError(
      403,
      "ORDER_FORBIDDEN",
      "You do not have permission to access this order.",
    );
  }

  const synced = await syncOrderProgress(orderId);
  if (!synced) {
    throw new AppError(404, "ORDER_NOT_FOUND", `Order "${orderId}" was not found.`);
  }

  return formatOrderResponse(synced);
}

export async function cancelOrderForUser(
  userId: string,
  orderId: string,
  reason?: string,
) {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) {
    throw new AppError(404, "ORDER_NOT_FOUND", `Order "${orderId}" was not found.`);
  }
  if (existing.userId !== userId) {
    throw new AppError(
      403,
      "ORDER_FORBIDDEN",
      "You do not have permission to cancel this order.",
    );
  }

  const synced = await syncOrderProgress(orderId);
  if (!synced) {
    throw new AppError(404, "ORDER_NOT_FOUND", `Order "${orderId}" was not found.`);
  }

  if (synced.status === "CANCELLED") {
    return {
      cancelled: false,
      orderId: synced.id,
      status: synced.status,
      reason: "Order is already cancelled.",
    };
  }

  if (!isOrderCancellable(synced.status)) {
    return {
      cancelled: false,
      orderId: synced.id,
      status: synced.status,
      reason: `Order cannot be cancelled once it is ${synced.status}.`,
    };
  }

  if (!isValidOrderTransition(synced.status, "CANCELLED")) {
    return {
      cancelled: false,
      orderId: synced.id,
      status: synced.status,
      reason: `Transition from ${synced.status} to CANCELLED is not permitted.`,
    };
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    await tx.orderStatusEvent.create({
      data: {
        orderId,
        previousStatus: synced.status,
        nextStatus: "CANCELLED",
        occurredAt: now,
      },
    });
    return tx.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED" },
      include: {
        statusEvents: { orderBy: { occurredAt: "asc" } },
        items: { include: { dish: true } },
        restaurant: true,
      },
    });
  });

  orderEventBus.emitOrderUpdate({
    orderId,
    userId,
    status: "CANCELLED",
    previousStatus: synced.status,
    occurredAt: now.toISOString(),
  });

  return {
    cancelled: true,
    orderId: updated.id,
    status: updated.status,
    reason: reason || "Cancelled by user request.",
    order: formatOrderResponse(updated),
  };
}

export async function listOrdersForUser(userId: string) {
  const orders = await prisma.order.findMany({
    where: { userId },
    orderBy: { placedAt: "desc" },
    take: 25,
    select: { id: true },
  });

  const results = [];
  for (const o of orders) {
    const synced = await syncOrderProgress(o.id);
    if (synced) results.push(formatOrderResponse(synced));
  }
  return results;
}

export async function getUserOrderHistoryPreferences(userId: string) {
  const { profile } = await getUserProfileOrThrow(userId);
  const history = await prisma.orderHistory.findMany({
    where: { userId },
    include: {
      restaurant: true,
      dish: true,
    },
    orderBy: [{ frequency: "desc" }, { lastOrderedAt: "desc" }],
    take: 15,
  });

  return history.map((h) => {
    const safety = validateDishForUser(h.dish, {
      diet: profile.diet,
      allergens: profile.allergens,
    });
    return {
      restaurantId: h.restaurantId,
      restaurantName: h.restaurant.name,
      restaurantIsOpen: h.restaurant.isOpen,
      dishId: h.dishId,
      dishName: h.dish.name,
      priceRupees: paiseToRupees(h.dish.price),
      frequency: h.frequency,
      lastOrderedAt: h.lastOrderedAt.toISOString(),
      currentlyOrderable: safety.safe && h.restaurant.isOpen,
      ineligibilityReasons: !h.restaurant.isOpen
        ? ["Restaurant is currently closed.", ...safety.reasons]
        : safety.reasons,
    };
  });
}

function formatOrderResponse(order: {
  id: string;
  userId: string;
  restaurantId: string;
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryAddress: string;
  estimatedMinutes: number;
  placedAt: Date;
  updatedAt: Date;
  restaurant: { id: string; name: string; city: string };
  items: Array<{
    dishId: string;
    quantity: number;
    unitPrice: number;
    dish: { name: string };
  }>;
  statusEvents: Array<{
    previousStatus: OrderStatus | null;
    nextStatus: OrderStatus;
    occurredAt: Date;
  }>;
}) {
  return {
    orderId: order.id,
    status: order.status,
    cancellable: isOrderCancellable(order.status),
    restaurant: {
      id: order.restaurant.id,
      name: order.restaurant.name,
      city: order.restaurant.city,
    },
    deliveryAddress: order.deliveryAddress,
    estimatedMinutes: order.estimatedMinutes,
    subtotalPaise: order.subtotal,
    subtotalRupees: paiseToRupees(order.subtotal),
    deliveryFeePaise: order.deliveryFee,
    deliveryFeeRupees: paiseToRupees(order.deliveryFee),
    totalPaise: order.total,
    totalRupees: paiseToRupees(order.total),
    placedAt: order.placedAt.toISOString(),
    items: order.items.map((i) => ({
      dishId: i.dishId,
      name: i.dish.name,
      quantity: i.quantity,
      unitPricePaise: i.unitPrice,
      unitPriceRupees: paiseToRupees(i.unitPrice),
      lineTotalPaise: i.unitPrice * i.quantity,
      lineTotalRupees: paiseToRupees(i.unitPrice * i.quantity),
    })),
    statusHistory: order.statusEvents.map((e) => ({
      previousStatus: e.previousStatus,
      status: e.nextStatus,
      occurredAt: e.occurredAt.toISOString(),
    })),
  };
}
