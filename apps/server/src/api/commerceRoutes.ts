import { Router } from "express";
import {
  AddToCartInputSchema,
  CancelOrderInputSchema,
  PlaceOrderInputSchema,
  PreviewOrderInputSchema,
  SearchRestaurantsInputSchema,
  UpdateCartItemSchema,
  type DietType,
  type SpiceLevel,
} from "@twiggy/shared";
import { requireAuth } from "../auth/middleware.js";
import {
  addToCartForUser,
  cancelOrderForUser,
  clearCartForUser,
  getMenuForUser,
  getUserOrderHistoryPreferences,
  listOrdersForUser,
  placeOrderForUser,
  previewOrderForUser,
  searchRestaurantsForUser,
  trackOrderForUser,
  updateCartItemQuantityForUser,
  viewCartForUser,
} from "../commerce/commerceService.js";
import { orderEventBus, type OrderUpdateEvent } from "../events/eventBus.js";
import { syncOrderProgress } from "../simulation/orderLifecycle.js";
import { prisma } from "../db/prisma.js";

export const commerceRouter = Router();

commerceRouter.use(requireAuth);

commerceRouter.get("/restaurants", async (req, res, next) => {
  try {
    const q = req.query;
    const rawAllergens =
      typeof q.allergens === "string"
        ? q.allergens
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    const parsed = SearchRestaurantsInputSchema.safeParse({
      city: typeof q.city === "string" && q.city ? q.city : undefined,
      cuisine:
        typeof q.cuisine === "string" && q.cuisine ? q.cuisine : undefined,
      diet: typeof q.diet === "string" && q.diet ? (q.diet as DietType) : undefined,
      allergens: rawAllergens,
      max_price: q.max_price ? Number(q.max_price) : undefined,
      min_rating: q.min_rating ? Number(q.min_rating) : undefined,
      max_eta_minutes: q.max_eta_minutes
        ? Number(q.max_eta_minutes)
        : undefined,
      spice_level:
        typeof q.spice_level === "string" && q.spice_level
          ? (q.spice_level as SpiceLevel)
          : undefined,
      search_query:
        typeof q.search_query === "string" && q.search_query
          ? q.search_query
          : undefined,
      only_open: q.only_open === "false" ? false : true,
      limit: q.limit ? Number(q.limit) : 15,
    });

    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid restaurant search parameters.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const result = await searchRestaurantsForUser(req.user!.id, parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

commerceRouter.get("/restaurants/:id/menu", async (req, res, next) => {
  try {
    const q = req.query;
    const result = await getMenuForUser(req.user!.id, {
      restaurant_id: req.params.id,
      diet: typeof q.diet === "string" && q.diet ? (q.diet as DietType) : undefined,
      max_price: q.max_price ? Number(q.max_price) : undefined,
      spice_level:
        typeof q.spice_level === "string" && q.spice_level
          ? (q.spice_level as SpiceLevel)
          : undefined,
      only_available: q.only_available === "false" ? false : true,
      search_query:
        typeof q.search_query === "string" && q.search_query
          ? q.search_query
          : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

commerceRouter.get("/cart", async (req, res, next) => {
  try {
    const cart = await viewCartForUser(req.user!.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

commerceRouter.post("/cart/items", async (req, res, next) => {
  try {
    const parsed = AddToCartInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid add-to-cart payload.",
        details: parsed.error.flatten(),
      });
      return;
    }
    const cart = await addToCartForUser(req.user!.id, parsed.data);
    res.status(201).json(cart);
  } catch (err) {
    next(err);
  }
});

commerceRouter.patch("/cart/items/:dishId", async (req, res, next) => {
  try {
    const parsed = UpdateCartItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid quantity.",
        details: parsed.error.flatten(),
      });
      return;
    }
    const cart = await updateCartItemQuantityForUser(
      req.user!.id,
      req.params.dishId,
      parsed.data.quantity,
    );
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

commerceRouter.delete("/cart", async (req, res, next) => {
  try {
    const cart = await clearCartForUser(req.user!.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

commerceRouter.post("/orders/preview", async (req, res, next) => {
  try {
    const parsed = PreviewOrderInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid preview payload.",
        details: parsed.error.flatten(),
      });
      return;
    }
    const preview = await previewOrderForUser(req.user!.id, parsed.data);
    res.json(preview);
  } catch (err) {
    next(err);
  }
});

commerceRouter.post("/orders", async (req, res, next) => {
  try {
    const parsed = PlaceOrderInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "A valid confirmation_id is required to place an order.",
        details: parsed.error.flatten(),
      });
      return;
    }
    const order = await placeOrderForUser(req.user!.id, parsed.data);
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

commerceRouter.get("/orders", async (req, res, next) => {
  try {
    const orders = await listOrdersForUser(req.user!.id);
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

commerceRouter.get("/orders/:id", async (req, res, next) => {
  try {
    const order = await trackOrderForUser(req.user!.id, req.params.id);
    res.json(order);
  } catch (err) {
    next(err);
  }
});

commerceRouter.post("/orders/:id/cancel", async (req, res, next) => {
  try {
    const parsed = CancelOrderInputSchema.safeParse({
      order_id: req.params.id,
      reason: req.body?.reason,
    });
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Invalid cancellation request.",
        details: parsed.error.flatten(),
      });
      return;
    }
    const result = await cancelOrderForUser(
      req.user!.id,
      parsed.data.order_id,
      parsed.data.reason,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * Live SSE tracking stream (G3)
 */
commerceRouter.get("/orders/:id/stream", async (req, res, next) => {
  try {
    const orderId = req.params.id;
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      res.status(404).json({ error: "ORDER_NOT_FOUND", message: "Order not found." });
      return;
    }
    if (order.userId !== req.user!.id) {
      res.status(403).json({ error: "ORDER_FORBIDDEN", message: "Forbidden." });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const current = await trackOrderForUser(req.user!.id, orderId);
    res.write(`event: status\ndata: ${JSON.stringify(current)}\n\n`);

    if (current.status === "DELIVERED" || current.status === "CANCELLED") {
      res.end();
      return;
    }

    const onUpdate = async (_evt: OrderUpdateEvent) => {
      try {
        const latest = await trackOrderForUser(req.user!.id, orderId);
        res.write(`event: status\ndata: ${JSON.stringify(latest)}\n\n`);
        if (latest.status === "DELIVERED" || latest.status === "CANCELLED") {
          cleanup();
          res.end();
        }
      } catch {
        // Ignore stream write failures on closed sockets
      }
    };

    const syncInterval = setInterval(async () => {
      await syncOrderProgress(orderId);
    }, 1500);

    const cleanup = () => {
      clearInterval(syncInterval);
      orderEventBus.off(`order:${orderId}`, onUpdate);
    };

    orderEventBus.on(`order:${orderId}`, onUpdate);
    req.on("close", cleanup);
  } catch (err) {
    next(err);
  }
});

commerceRouter.get("/preferences/history", async (req, res, next) => {
  try {
    const history = await getUserOrderHistoryPreferences(req.user!.id);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});
