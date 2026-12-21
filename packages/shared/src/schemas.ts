import { z } from "zod";
import { DIET_TYPES, ORDER_STATUSES, SPICE_LEVELS } from "./constants.js";

export const DietSchema = z.enum(DIET_TYPES);
export const SpiceLevelSchema = z.enum(SPICE_LEVELS);
export const OrderStatusSchema = z.enum(ORDER_STATUSES);

export const EvalTokenRequestSchema = z.object({
  diet: DietSchema,
  allergens: z.array(z.string().trim().min(1)).default([]),
  city: z.string().trim().min(1).max(80),
  budget: z.number().positive().max(100_000),
});

export const SignupRequestSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  diet: DietSchema.default("veg"),
  allergens: z.array(z.string().trim().min(1)).default([]),
  city: z.string().trim().min(1).max(80).default("Bengaluru"),
  address: z.string().trim().min(3).max(240).optional(),
  budgetRupees: z.number().positive().max(100_000).default(500),
});

export const LoginRequestSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  diet: DietSchema.optional(),
  allergens: z.array(z.string().trim().min(1)).optional(),
  city: z.string().trim().min(1).max(80).optional(),
  address: z.string().trim().min(3).max(240).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  budgetRupees: z.number().positive().max(100_000).optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
});

export const SearchRestaurantsInputSchema = z.object({
  city: z.string().trim().min(1).optional(),
  cuisine: z.string().trim().min(1).optional(),
  diet: DietSchema.optional(),
  allergens: z.array(z.string().trim().min(1)).optional(),
  max_price: z.number().positive().max(100_000).optional(),
  min_rating: z.number().min(0).max(5).optional(),
  max_eta_minutes: z.number().int().positive().max(240).optional(),
  spice_level: SpiceLevelSchema.optional(),
  search_query: z.string().trim().max(200).optional(),
  only_open: z.boolean().default(true),
  limit: z.number().int().min(1).max(50).default(15),
});

export const GetMenuInputSchema = z.object({
  restaurant_id: z.string().trim().min(1),
  diet: DietSchema.optional(),
  allergens: z.array(z.string().trim().min(1)).optional(),
  max_price: z.number().positive().max(100_000).optional(),
  spice_level: SpiceLevelSchema.optional(),
  only_available: z.boolean().default(true),
  search_query: z.string().trim().max(200).optional(),
});

export const AddToCartInputSchema = z.object({
  restaurant_id: z.string().trim().min(1),
  dish_id: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
  replace_different_restaurant: z.boolean().default(false),
});

export const UpdateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(20),
});

export const PreviewOrderInputSchema = z.object({
  cart_id: z.string().trim().min(1).optional(),
  max_budget_rupees: z.number().positive().max(100_000).optional(),
  high_value_confirmed: z.boolean().optional(),
});

export const PlaceOrderInputSchema = z.object({
  confirmation_id: z.string().trim().min(16),
  high_value_confirmed: z.boolean().optional(),
  idempotency_key: z.string().trim().min(8).max(128).optional(),
});

export const TrackOrderInputSchema = z.object({
  order_id: z.string().trim().min(1),
});

export const CancelOrderInputSchema = z.object({
  order_id: z.string().trim().min(1),
  reason: z.string().trim().max(240).optional(),
});
