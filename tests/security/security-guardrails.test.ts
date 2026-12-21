import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../apps/server/src/app.js";
import { prisma } from "../../apps/server/src/db/prisma.js";
import { importDatasetToDatabase } from "../../apps/server/src/db/importer.js";
import { authenticatedInProcessMcpFetch } from "../../apps/server/src/mcp/mcpServer.js";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

let dbReady = false;

describe("Security and Guardrail Regression Tests", () => {
  const app = createApp();

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) return;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbReady = true;
      await importDatasetToDatabase(
        prisma,
        path.resolve(process.cwd(), "datasets/fixtures"),
      );
    } catch {
      dbReady = false;
    }
  });

  afterAll(async () => {
    if (dbReady) await prisma.$disconnect();
  });

  it("rejects unauthenticated requests to /mcp and protected commerce routes", async () => {
    const mcpRes = await request(app).post("/mcp").send({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    });
    expect(mcpRes.status).toBe(401);

    const cartRes = await request(app).get("/api/cart");
    expect(cartRes.status).toBe(401);
  });

  it("enforces cross-user isolation, replay protection, high-value gate, and allergen blocks", async ({
    skip,
  }) => {
    if (!dbReady) skip();

    const tokenARes = await request(app).post("/api/eval/token").send({
      diet: "veg",
      allergens: ["peanuts"],
      city: "Bengaluru",
      budget: 500,
    });
    const tokenBRes = await request(app).post("/api/eval/token").send({
      diet: "veg",
      allergens: [],
      city: "Bengaluru",
      budget: 5000,
    });
    const tokenA = tokenARes.body.token as string;
    const tokenB = tokenBRes.body.token as string;

    const connectMcp = async (tok: string) => {
      const client = new Client({ name: "sec-test", version: "1.0.0" });
      await client.connect(
        new StreamableHTTPClientTransport(
          new URL("http://internal.twiggy.local/mcp"),
          {
            requestInit: { headers: { Authorization: `Bearer ${tok}` } },
            fetch: (url, init) => authenticatedInProcessMcpFetch(url, init),
          },
        ),
      );
      return client;
    };

    const mcpA = await connectMcp(tokenA);
    const mcpB = await connectMcp(tokenB);

    try {
      // Peanut allergen block
      const peanutBlock = await mcpA.callTool({
        name: "add_to_cart",
        arguments: {
          restaurant_id: "fixture_rest_blr_spice",
          dish_id: "fixture_dish_3",
          quantity: 1,
        },
      });
      expect(peanutBlock.isError).toBe(true);

      // Closed restaurant block
      const closedBlock = await mcpA.callTool({
        name: "add_to_cart",
        arguments: {
          restaurant_id: "fixture_rest_blr_closed",
          dish_id: "fixture_dish_8",
          quantity: 1,
        },
      });
      expect(closedBlock.isError).toBe(true);

      // Valid item for A + cross-user confirmation theft attempt by B
      await mcpA.callTool({
        name: "add_to_cart",
        arguments: {
          restaurant_id: "fixture_rest_blr_spice",
          dish_id: "fixture_dish_1",
          quantity: 1,
        },
      });
      const prevA = await mcpA.callTool({
        name: "preview_order",
        arguments: {},
      });
      const confA = (prevA.structuredContent as any).confirmation_id as string;

      const stealAttempt = await mcpB.callTool({
        name: "place_order",
        arguments: { confirmation_id: confA },
      });
      expect(stealAttempt.isError).toBe(true);

      // Place order for A, then attempt replay
      const okOrder = await mcpA.callTool({
        name: "place_order",
        arguments: { confirmation_id: confA },
      });
      expect(okOrder.isError).toBeFalsy();

      const replay = await mcpA.callTool({
        name: "place_order",
        arguments: { confirmation_id: confA },
      });
      expect(replay.isError).toBe(true);

      // High-value (> ₹2,000) order blocked without explicit high_value_confirmed
      await mcpB.callTool({
        name: "add_to_cart",
        arguments: {
          restaurant_id: "fixture_rest_blr_spice",
          dish_id: "fixture_dish_5",
          quantity: 1,
        },
      });
      const prevHigh = await mcpB.callTool({
        name: "preview_order",
        arguments: {},
      });
      const confHigh = (prevHigh.structuredContent as any)
        .confirmation_id as string;
      const blockedHigh = await mcpB.callTool({
        name: "place_order",
        arguments: { confirmation_id: confHigh },
      });
      expect(blockedHigh.isError).toBe(true);
    } finally {
      await mcpA.close();
      await mcpB.close();
    }
  });
});
