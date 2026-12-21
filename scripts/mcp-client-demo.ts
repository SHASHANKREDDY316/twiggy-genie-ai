import "dotenv/config";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

const BASE_URL = process.env.TWIGGY_BASE_URL || "http://localhost:4000";

function parseToolJson(res: Awaited<ReturnType<Client["callTool"]>>): Record<string, unknown> {
  if (res.structuredContent && typeof res.structuredContent === "object") {
    return res.structuredContent as Record<string, unknown>;
  }
  const text = (res.content ?? []).find(
    (c): c is { type: "text"; text: string } => c.type === "text",
  )?.text;
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

async function main() {
  console.log(`Target server: ${BASE_URL}`);

  // 1. Request evaluation token
  const tokenRes = await fetch(`${BASE_URL}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diet: "veg",
      allergens: ["peanuts"],
      city: "Bengaluru",
      budget: 500,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`Failed to obtain eval token: ${tokenRes.status} ${await tokenRes.text()}`);
  }
  const { token } = (await tokenRes.json()) as { token: string };
  console.log("1. Obtained isolated evaluation bearer token.");

  // 2. Connect to Streamable HTTP MCP server
  const transport = new StreamableHTTPClientTransport(
    new URL(`${BASE_URL}/mcp`),
    {
      requestInit: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    },
  );
  const client = new Client({
    name: "twiggy-mcp-verifier",
    version: "1.0.0",
  });
  await client.connect(transport);
  console.log("2. Connected to MCP server via Streamable HTTP.");

  try {
    // 3. List tools
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    console.log("3. Discovered MCP tools:", names.join(", "));

    // 4. Search restaurants
    const searchRes = await client.callTool({
      name: "search_restaurants",
      arguments: {
        city: "Bengaluru",
        max_price: 300,
        spice_level: "spicy",
      },
    });
    const searchJson = parseToolJson(searchRes);
    const restaurants = (searchJson.restaurants as Array<Record<string, unknown>>) ?? [];
    if (restaurants.length === 0) {
      throw new Error("No eligible restaurants found for Bengaluru veg/no-peanuts query.");
    }
    const firstRestId = String(restaurants[0].id);
    console.log(`4. search_restaurants matched ${restaurants.length} restaurant(s); picked ${firstRestId}.`);

    // 5. Read menu
    const menuRes = await client.callTool({
      name: "get_menu",
      arguments: { restaurant_id: firstRestId },
    });
    const menuJson = parseToolJson(menuRes);
    const dishes = (menuJson.dishes as Array<Record<string, unknown>>) ?? [];
    const eligibleDish = dishes.find((d) => d.isEligibleForUser === true);
    if (!eligibleDish) {
      throw new Error(`No eligible dish found in menu of ${firstRestId}.`);
    }
    console.log(`5. get_menu returned ${dishes.length} dish(es); selected "${String(eligibleDish.name)}".`);

    // 6. Add eligible dish to cart
    const addRes = await client.callTool({
      name: "add_to_cart",
      arguments: {
        restaurant_id: firstRestId,
        dish_id: String(eligibleDish.id),
        quantity: 1,
      },
    });
    if (addRes.isError) {
      throw new Error(`add_to_cart failed unexpectedly: ${JSON.stringify(addRes)}`);
    }
    console.log("6. add_to_cart succeeded.");

    // 7. Verify direct place_order WITHOUT confirmation fails
    const unconfirmedOrder = await client.callTool({
      name: "place_order",
      arguments: { confirmation_id: "invalid_unconfirmed_token_123456" },
    });
    if (!unconfirmedOrder.isError) {
      throw new Error("SECURITY FAILURE: place_order succeeded without a valid confirmation_id!");
    }
    console.log("7. Verified direct place_order without valid confirmation_id is rejected.");

    // 8. Preview order
    const previewRes = await client.callTool({
      name: "preview_order",
      arguments: {},
    });
    const previewJson = parseToolJson(previewRes);
    const confirmationId = String(previewJson.confirmation_id || "");
    if (!confirmationId) {
      throw new Error("preview_order did not return confirmation_id.");
    }
    console.log(`8. preview_order issued confirmation_id (Total ₹${String(previewJson.totalRupees)}).`);

    // 9. Place order with confirmation
    const placeRes = await client.callTool({
      name: "place_order",
      arguments: { confirmation_id: confirmationId },
    });
    if (placeRes.isError) {
      throw new Error(`place_order failed: ${JSON.stringify(placeRes)}`);
    }
    const orderJson = parseToolJson(placeRes);
    const orderId = String(orderJson.orderId);
    console.log(`9. place_order succeeded: ${orderId} (${String(orderJson.status)}).`);

    // 10. Track order
    const trackRes = await client.callTool({
      name: "track_order",
      arguments: { order_id: orderId },
    });
    const trackJson = parseToolJson(trackRes);
    console.log(`10. track_order succeeded: status=${String(trackJson.status)}, ETA=${String(trackJson.estimatedMinutes)} min.`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("MCP client demo failed:", err);
  process.exit(1);
});
