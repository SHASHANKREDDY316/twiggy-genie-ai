import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { createApp } from "../../apps/server/src/app.js";
import { prisma } from "../../apps/server/src/db/prisma.js";
import { importDatasetToDatabase } from "../../apps/server/src/db/importer.js";
import { authenticatedInProcessMcpFetch } from "../../apps/server/src/mcp/mcpServer.js";

let dbReady = false;

async function checkDb() {
  if (!process.env.DATABASE_URL) return false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

describe("Commerce API + Streamable HTTP MCP Integration", () => {
  const app = createApp();

  beforeAll(async () => {
    dbReady = await checkDb();
    if (dbReady) {
      await importDatasetToDatabase(
        prisma,
        path.resolve(process.cwd(), "datasets/fixtures"),
      );
    }
  });

  afterAll(async () => {
    if (dbReady) {
      await prisma.$disconnect();
    }
  });

  it("issues an isolated evaluation token and completes full MCP ordering lifecycle", async ({
    skip,
  }) => {
    if (!dbReady) skip();

    // 1. POST /api/eval/token
    const tokenRes = await request(app).post("/api/eval/token").send({
      diet: "veg",
      allergens: ["peanuts"],
      city: "Bengaluru",
      budget: 500,
    });
    expect(tokenRes.status).toBe(200);
    expect(typeof tokenRes.body.token).toBe("string");
    const token = tokenRes.body.token as string;

    // 2. Connect real MCP Client over StreamableHTTPClientTransport
    const transport = new StreamableHTTPClientTransport(
      new URL("http://internal.twiggy.local/mcp"),
      {
        requestInit: {
          headers: { Authorization: `Bearer ${token}` },
        },
        fetch: (url, init) => authenticatedInProcessMcpFetch(url, init),
      },
    );
    const client = new Client({ name: "integration-test", version: "1.0.0" });
    await client.connect(transport);

    try {
      const { tools } = await client.listTools();
      const toolNames = tools.map((t) => t.name).sort();
      expect(toolNames).toEqual([
        "add_to_cart",
        "cancel_order",
        "get_menu",
        "place_order",
        "preview_order",
        "search_restaurants",
        "track_order",
        "view_cart",
      ]);

      // Search
      const searchRes = await client.callTool({
        name: "search_restaurants",
        arguments: { city: "Bengaluru", max_price: 300, spice_level: "spicy" },
      });
      expect(searchRes.isError).toBeFalsy();
      const searchData = searchRes.structuredContent as any;
      expect(searchData.restaurants.length).toBeGreaterThan(0);

      const restId = searchData.restaurants[0].id as string;

      // Menu
      const menuRes = await client.callTool({
        name: "get_menu",
        arguments: { restaurant_id: restId },
      });
      expect(menuRes.isError).toBeFalsy();
      const menuData = menuRes.structuredContent as any;
      const eligible = menuData.dishes.find(
        (d: any) => d.isEligibleForUser === true && d.priceRupees <= 300,
      );
      expect(eligible).toBeDefined();

      // Add to cart
      const addRes = await client.callTool({
        name: "add_to_cart",
        arguments: {
          restaurant_id: restId,
          dish_id: eligible.id,
          quantity: 1,
        },
      });
      expect(addRes.isError).toBeFalsy();

      // Preview
      const previewRes = await client.callTool({
        name: "preview_order",
        arguments: {},
      });
      expect(previewRes.isError).toBeFalsy();
      const previewData = previewRes.structuredContent as any;
      expect(previewData.confirmation_id).toMatch(/^conf_/);

      // Place order
      const placeRes = await client.callTool({
        name: "place_order",
        arguments: { confirmation_id: previewData.confirmation_id },
      });
      expect(placeRes.isError).toBeFalsy();
      const orderData = placeRes.structuredContent as any;
      expect(orderData.status).toBe("PLACED");

      // Track order
      const trackRes = await client.callTool({
        name: "track_order",
        arguments: { order_id: orderData.orderId },
      });
      expect(trackRes.isError).toBeFalsy();

      // Cancel order
      const cancelRes = await client.callTool({
        name: "cancel_order",
        arguments: { order_id: orderData.orderId, reason: "Integration test" },
      });
      expect(cancelRes.isError).toBeFalsy();
      expect((cancelRes.structuredContent as any).cancelled).toBe(true);
    } finally {
      await client.close();
    }
  });
});
