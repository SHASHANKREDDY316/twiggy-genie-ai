import {
  createMcpHandler,
  McpServer,
  OAuthError,
  OAuthErrorCode,
  verifyBearerToken,
  type AuthInfo,
  type McpRequestContext,
} from "@modelcontextprotocol/server";
import {
  requireBearerAuth,
  type OAuthTokenVerifier,
} from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import * as z from "zod/v4";
import {
  AddToCartInputSchema,
  CancelOrderInputSchema,
  GetMenuInputSchema,
  PlaceOrderInputSchema,
  PreviewOrderInputSchema,
  SearchRestaurantsInputSchema,
  TrackOrderInputSchema,
} from "@twiggy/shared";
import { prisma } from "../db/prisma.js";
import { hashBearerToken } from "../auth/tokens.js";
import {
  addToCartForUser,
  cancelOrderForUser,
  getMenuForUser,
  placeOrderForUser,
  previewOrderForUser,
  searchRestaurantsForUser,
  trackOrderForUser,
  viewCartForUser,
} from "../commerce/commerceService.js";
import { AppError } from "../utils/errors.js";

export const mcpTokenVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token: string): Promise<AuthInfo> {
    if (!token || token.trim().length < 8) {
      throw new OAuthError(
        OAuthErrorCode.InvalidToken,
        "Missing or malformed bearer token.",
      );
    }

    const tokenHash = hashBearerToken(token.trim());
    const record = await prisma.apiToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true },
    });

    if (!record) {
      throw new OAuthError(
        OAuthErrorCode.InvalidToken,
        "Invalid bearer token.",
      );
    }

    if (record.expiresAt && record.expiresAt.getTime() <= Date.now()) {
      throw new OAuthError(
        OAuthErrorCode.InvalidToken,
        "Bearer token has expired.",
      );
    }

    prisma.apiToken
      .update({
        where: { id: record.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {});

    const expiresAt = record.expiresAt
      ? Math.floor(record.expiresAt.getTime() / 1000)
      : Math.floor(Date.now() / 1000) + 86400 * 30;

    return {
      token,
      clientId: record.userId,
      scopes: ["mcp"],
      expiresAt,
    };
  },
};

function toolSuccess<T extends Record<string, unknown>>(payload: T) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload) }],
    structuredContent: payload,
  };
}

function toolFailure(err: unknown) {
  const code = err instanceof AppError ? err.code : "TOOL_EXECUTION_ERROR";
  const message =
    err instanceof Error ? err.message : "Unexpected tool execution failure.";
  const payload = {
    error: code,
    message,
    details: err instanceof AppError ? err.details : undefined,
  };
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload) }],
    isError: true as const,
  };
}

function getAuthenticatedUserId(ctx: McpRequestContext): string {
  const userId = ctx.authInfo?.clientId;
  if (!userId) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authenticated user identity could not be resolved.",
    );
  }
  return userId;
}

const SearchRestaurantsOutputSchema = z.object({
  appliedSafetyFilters: z.object({
    diet: z.string(),
    allergens: z.array(z.string()),
    city: z.string(),
    maxPriceRupees: z.number().nullable(),
    maxEtaMinutes: z.number().nullable(),
  }),
  etaDisclaimer: z.string(),
  totalMatches: z.number(),
  restaurants: z.array(z.record(z.string(), z.unknown())),
});

const GetMenuOutputSchema = z.object({
  restaurant: z.record(z.string(), z.unknown()),
  appliedSafetyFilters: z.record(z.string(), z.unknown()),
  dishes: z.array(z.record(z.string(), z.unknown())),
});

const CartOutputSchema = z.object({
  cartId: z.string().nullable(),
  version: z.number(),
  restaurant: z.record(z.string(), z.unknown()).nullable(),
  items: z.array(z.record(z.string(), z.unknown())),
  subtotalPaise: z.number(),
  subtotalRupees: z.number(),
  deliveryFeePaise: z.number(),
  deliveryFeeRupees: z.number(),
  totalPaise: z.number(),
  totalRupees: z.number(),
  estimatedEtaMinutes: z.number().nullable(),
  etaDetails: z.record(z.string(), z.unknown()).nullable(),
  requiresHighValueConfirmation: z.boolean(),
  warnings: z.array(z.string()),
  isOrderable: z.boolean(),
});

const PreviewOrderOutputSchema = z.object({
  confirmation_id: z.string(),
  expires_at: z.string(),
  cartId: z.string(),
  cartVersion: z.number(),
  restaurant: z.record(z.string(), z.unknown()),
  deliveryAddress: z.string(),
  items: z.array(z.record(z.string(), z.unknown())),
  subtotalPaise: z.number(),
  subtotalRupees: z.number(),
  deliveryFeePaise: z.number(),
  deliveryFeeRupees: z.number(),
  totalPaise: z.number(),
  totalRupees: z.number(),
  estimatedEtaMinutes: z.number(),
  etaDetails: z.record(z.string(), z.unknown()),
  dietaryValidationPassed: z.boolean(),
  allergenValidationPassed: z.boolean(),
  requiresHighValueConfirmation: z.boolean(),
  highValueConfirmed: z.boolean(),
  warnings: z.array(z.string()),
});

const OrderOutputSchema = z.object({
  orderId: z.string(),
  status: z.string(),
  cancellable: z.boolean(),
  restaurant: z.record(z.string(), z.unknown()),
  deliveryAddress: z.string(),
  estimatedMinutes: z.number(),
  subtotalPaise: z.number(),
  subtotalRupees: z.number(),
  deliveryFeePaise: z.number(),
  deliveryFeeRupees: z.number(),
  totalPaise: z.number(),
  totalRupees: z.number(),
  placedAt: z.string(),
  items: z.array(z.record(z.string(), z.unknown())),
  statusHistory: z.array(z.record(z.string(), z.unknown())),
});

const CancelOrderOutputSchema = z.object({
  cancelled: z.boolean(),
  orderId: z.string(),
  status: z.string(),
  reason: z.string(),
  order: OrderOutputSchema.optional(),
});

export function buildTwiggyMcpServer(ctx: McpRequestContext): McpServer {
  const server = new McpServer({
    name: "twiggy-genie-mcp",
    version: "1.0.0",
  });

  server.registerTool(
    "search_restaurants",
    {
      description:
        "Search eligible open restaurants and matching dishes with deterministic diet, allergen, price, rating, and simulated ETA filters.",
      inputSchema: SearchRestaurantsInputSchema,
      outputSchema: SearchRestaurantsOutputSchema,
    },
    async (args) => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await searchRestaurantsForUser(userId, args);
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  server.registerTool(
    "get_menu",
    {
      description:
        "Retrieve a restaurant's menu with dish prices, allergens, preparation times, availability, and deterministic user eligibility.",
      inputSchema: GetMenuInputSchema,
      outputSchema: GetMenuOutputSchema,
    },
    async (args) => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await getMenuForUser(userId, args);
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  server.registerTool(
    "add_to_cart",
    {
      description:
        "Add an eligible dish to the authenticated user's cart after enforcing dietary, allergen, availability, and open-restaurant checks.",
      inputSchema: AddToCartInputSchema,
      outputSchema: CartOutputSchema,
    },
    async (args) => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await addToCartForUser(userId, args);
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  server.registerTool(
    "view_cart",
    {
      description:
        "View the authenticated user's active cart, itemized prices, delivery fee, simulated ETA, and constraint warnings.",
      inputSchema: z.object({}),
      outputSchema: CartOutputSchema,
    },
    async () => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await viewCartForUser(userId);
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  server.registerTool(
    "preview_order",
    {
      description:
        "Preview the current cart, validate dietary/allergen/budget policies, and generate a short-lived cryptographic confirmation_id bound to the user and cart version.",
      inputSchema: PreviewOrderInputSchema,
      outputSchema: PreviewOrderOutputSchema,
    },
    async (args) => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await previewOrderForUser(userId, args);
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  server.registerTool(
    "place_order",
    {
      description:
        "Place an order atomically using an unexpired, unconsumed confirmation_id from preview_order.",
      inputSchema: PlaceOrderInputSchema,
      outputSchema: OrderOutputSchema,
    },
    async (args) => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await placeOrderForUser(userId, args);
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  server.registerTool(
    "track_order",
    {
      description:
        "Track an authenticated user's order status, transition history, and simulated delivery ETA.",
      inputSchema: TrackOrderInputSchema,
      outputSchema: OrderOutputSchema,
    },
    async (args) => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await trackOrderForUser(userId, args.order_id);
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  server.registerTool(
    "cancel_order",
    {
      description:
        "Attempt to cancel an authenticated user's order according to valid order state-machine transition rules.",
      inputSchema: CancelOrderInputSchema,
      outputSchema: CancelOrderOutputSchema,
    },
    async (args) => {
      try {
        const userId = getAuthenticatedUserId(ctx);
        const result = await cancelOrderForUser(
          userId,
          args.order_id,
          args.reason,
        );
        return toolSuccess(result);
      } catch (err) {
        return toolFailure(err);
      }
    },
  );

  return server;
}

export const mcpHttpHandler = createMcpHandler(buildTwiggyMcpServer, {
  legacy: "stateless",
});

export const mcpExpressAuth = requireBearerAuth({
  verifier: mcpTokenVerifier,
  requiredScopes: ["mcp"],
});

export const mcpNodeHandler = toNodeHandler(mcpHttpHandler);

/**
 * Helper for in-process authenticated MCP fetch (used by Genie Agent & tests)
 * that executes the exact same Bearer verification and MCP Streamable HTTP handler.
 */
export async function authenticatedInProcessMcpFetch(
  url: string | URL,
  init?: RequestInit,
): Promise<Response> {
  const req = new Request(url, init);
  const authHeader = req.headers.get("authorization");
  let authInfo: AuthInfo;
  try {
    authInfo = await verifyBearerToken(authHeader, {
      verifier: mcpTokenVerifier,
      requiredScopes: ["mcp"],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid token";
    return Response.json(
      { error: "invalid_token", error_description: message },
      { status: 401 },
    );
  }
  return mcpHttpHandler.fetch(req, { authInfo });
}
