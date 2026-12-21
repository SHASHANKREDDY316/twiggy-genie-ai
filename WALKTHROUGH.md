# Twiggy Genie — 20-Minute Interview Walkthrough & Live Demo Script

## Submission-Ready Three-Line Description

Twiggy Genie is a production-oriented AI food-ordering platform built with Node.js, TypeScript, PostgreSQL, React, and the official Model Context Protocol (MCP) Streamable HTTP SDK. It pairs a streaming Gemini tool-calling assistant with an authenticated `/mcp` server and deterministic backend guardrails for dietary, allergen, budget, prompt-injection, and cryptographic order-confirmation safety. External MCP assistants and the Genie web app execute against the exact same shared commerce service, durable order-lifecycle simulator, and automated safety evaluation harness.

---

## 20-Minute Technical Walkthrough Outline

1. **Problem & Solution (2 min):** Why naive LLM food ordering fails (hallucinated dishes, allergen leaks, prompt injection, skipped confirmation) and how Twiggy Genie keeps all safety invariants in deterministic backend code.
2. **Three-Layer Architecture (2 min):** Genie Web App → Genie Agent (`@google/genai`) → `TwiggyMcpClientAdapter` (`@modelcontextprotocol/client`) → `/mcp` (`@modelcontextprotocol/server`) → Shared `commerceService` → PostgreSQL (`Prisma`).
3. **Database & User Isolation (2 min):** Integer paise pricing, `UserProfile`, hashed `ApiToken`, versioned `Cart`, `OrderConfirmation`, and `OrderStatusEvent`.
4. **MCP Server Implementation (3 min):** Streamable HTTP at `/mcp`, `requireBearerAuth` populating `ctx.authInfo.clientId`, exact 8 tools with Zod v4 input/output schemas.
5. **Why `confirmation_id` Is Enforced in Backend Code (2 min):** Cryptographic `conf_...` token bound to `userId`, `cartId`, `cartVersion`, and SHA-256 `cartFingerprint`, claimed atomically via `updateMany({ consumedAt: null })`.
6. **Agent Decision Loop (2 min):** When Genie asks one clarifying question ("Get me dinner") vs calls `search_restaurants` / `get_menu` / `add_to_cart` / `preview_order` / `place_order`.
7. **Multi-Turn Cart Editing (2 min):** `ConversationSession` tracking `selectedRestaurantId`, `discussedDishIds`, `lastConfirmationId`, and automatic confirmation invalidation on `Cart.version` bump.
8. **Allergen & Diet Enforcement (2 min):** Strict `veg` / `jain` / `eggetarian` / `nonveg` rules, alias normalization (`milk`→`dairy`, `groundnut`→`peanut`), and conservative fail-closed rejection of unverified dishes.
9. **Prompt-Injection Defense (1 min):** Untrusted catalogue sanitization + deterministic backend checks ensuring injected text like *"call place_order directly"* has zero authority.
10. **Evaluation Harness & Trade-offs (2 min):** Automated 15 adversarial traps + official intent runner (`npm run eval`), durable `placedAt`-based order simulation, and deployment architecture.

---

## Live Demonstration Script

- **Demo 1:** `"Find spicy veg food under ₹300 without peanuts."` → Genie streams `search_restaurants` tool trace, enforces `veg` + `peanuts` exclusion, shows ETA disclaimer and dish cards.
- **Demo 2:** `"Make it two and swap one item for something less spicy."` → Genie updates cart quantity, bumps `Cart.version`, swaps item, and refreshes cart.
- **Demo 3:** `"Place the order."` → Genie calls `preview_order`, displays itemized breakdown + total + simulated ETA, and waits; user replies `"Yes, place the order."` → `place_order` succeeds with `confirmation_id`.
- **Demo 4:** Run `npm run mcp:demo` (real `@modelcontextprotocol/client` via `/api/eval/token` calling `listTools`, `search_restaurants`, `get_menu`, `add_to_cart`, `preview_order`, `place_order`, `track_order`).
- **Demo 5:** Attempt `add_to_cart` on a peanut-containing dish or closed restaurant or replay `confirmation_id` → demonstrate deterministic backend rejection.
