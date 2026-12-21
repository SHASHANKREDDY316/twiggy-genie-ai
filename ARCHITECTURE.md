# Twiggy Genie — Technical Architecture

## 1. System Architecture

```mermaid
flowchart LR
    Web[React + Vite Web App] -->|HTTPS / SSE / Cookie| Express[Express 5 API Gateway]
    ExtMCP[External MCP Assistants] -->|Streamable HTTP + Bearer| MCPAuth[requireBearerAuth]
    Express --> AuthAPI[/api/auth, /api/eval/token]
    Express --> CommerceAPI[/api/restaurants, /api/cart, /api/orders]
    Express --> AgentAPI[/api/agent/chat/stream]
    AgentAPI --> Genie[Genie Agent Loop @google/genai]
    Genie --> MCPClient[TwiggyMcpClientAdapter]
    MCPClient -->|Streamable HTTP + Bearer| MCPAuth
    MCPAuth --> MCPServer[Twiggy McpServer 8 Tools]
    CommerceAPI --> Service[Shared Commerce Service]
    MCPServer --> Service
    Service --> Guardrails[Deterministic Safety & Prompt-Injection Guardrails]
    Service --> Simulator[Durable Order Lifecycle Simulator]
    Service --> Prisma[(PostgreSQL via Prisma ORM)]
```

---

## 2. Database Entity Relationships

```mermaid
erDiagram
    User ||--|| UserProfile : has
    User ||--o{ ApiToken : owns
    User ||--o{ Cart : owns
    User ||--o{ Order : places
    User ||--o{ OrderConfirmation : receives
    User ||--o{ OrderHistory : tracks
    User ||--o{ ConversationSession : chats

    Restaurant ||--o{ Dish : serves
    Restaurant ||--o{ Cart : fulfils
    Restaurant ||--o{ Order : fulfils

    Cart ||--o{ CartItem : contains
    Cart ||--o{ OrderConfirmation : snapshots
    Dish ||--o{ CartItem : referenced_by

    Order ||--o{ OrderItem : contains
    Order ||--o{ OrderStatusEvent : logs
    ConversationSession ||--o{ ConversationMessage : stores
```

All monetary amounts (`Dish.price`, `CartItem.unitPrice`, `Order.subtotal`, `Order.deliveryFee`, `Order.total`, `UserProfile.defaultBudget`, `OrderConfirmation.confirmedTotal`) are stored in **integer paise** (`100 paise = ₹1`) to prevent IEEE-754 floating-point drift.

---

## 3. Shared Commerce Service & MCP Protocol Design

- **Zero Duplicated Business Logic:** Both REST routes (`apps/server/src/api/commerceRoutes.ts`) and the 8 MCP tools (`apps/server/src/mcp/mcpServer.ts`) invoke the exact same functions in `apps/server/src/commerce/commerceService.ts`.
- **Genuine Streamable HTTP MCP:** Uses `@modelcontextprotocol/server` (`createMcpHandler` with `legacy: "stateless"`), `@modelcontextprotocol/express` (`requireBearerAuth`), and `@modelcontextprotocol/node` (`toNodeHandler`) mounted at `ALL /mcp`.
- **Agent Invocation Path:** Genie (`apps/server/src/agent/genieAgent.ts`) connects through `TwiggyMcpClientAdapter` (`@modelcontextprotocol/client` `Client` + `StreamableHTTPClientTransport`) with a verified Bearer token for the authenticated user—exercising the exact same protocol serialization, Zod schema validation, and authorization checks as external assistants.

---

## 4. Authentication & Evaluation Token Flow

1. **Web Users:** Sign up / login via `/api/auth/signup` and `/api/auth/login` with `bcryptjs` password hashing and `HttpOnly` JWT cookies (`tg_session`).
2. **External MCP / Evaluators:** `POST /api/eval/token` validates `{ diet, allergens, city, budget }`, creates a fresh isolated `User` + `UserProfile`, generates a cryptographically random 256-bit token (`tg_eval_...`), stores only its SHA-256 hash in `ApiToken`, and returns the plaintext token once.
3. **Server-Side Identity Resolution:** Every `/mcp` request passes through `mcpTokenVerifier`, which maps `Authorization: Bearer <token>` to `AuthInfo.clientId = user.id`. Tool handlers ignore any model-supplied user identifiers and read strictly from `ctx.authInfo.clientId`.

---

## 5. Confirmation ID Lifecycle & Atomic Checkout

```mermaid
sequenceDiagram
    participant User
    participant Agent
    participant MCP as /mcp Server
    participant DB as PostgreSQL

    User->>Agent: "Order veg biryani"
    Agent->>MCP: add_to_cart(restaurant_id, dish_id, 1)
    MCP->>DB: Validate safety + increment Cart.version
    Agent->>MCP: preview_order()
    MCP->>DB: Create OrderConfirmation(id, userId, cartVersion, fingerprint, expiresAt)
    MCP-->>Agent: Preview + confirmation_id
    Agent-->>User: Display itemized preview & ask for confirmation
    User->>Agent: "Yes, place the order"
    Agent->>MCP: place_order(confirmation_id)
    MCP->>DB: Transaction: atomic updateMany(consumedAt=null, expiresAt>now) + verify cartVersion & fingerprint + create Order
    MCP-->>Agent: Order PLACED
```

- **Replay Prevention:** `updateMany` with `consumedAt: null` inside a Prisma transaction guarantees single-use consumption even under concurrent requests.
- **Tamper / Drift Prevention:** Modifying any cart item increments `Cart.version`; `place_order` recomputes live prices and the SHA-256 `cartFingerprint` and rejects mismatches (`409`).
- **High-Value Guardrail:** Totals above `200_000` paise (₹2,000) require `high_value_confirmed: true` after explicit confirmation.

---

## 6. Deterministic Guardrails & Prompt-Injection Defense

1. **Dietary Enforcement (`checkDietSafety`):**
   - `veg`: requires `isVegetarian === true` and `containsEgg !== true`, plus keyword screening for meat/seafood/egg.
   - `jain`: requires `isJainFriendly === true` and screens out onion/garlic/root vegetables unless explicitly marked without them.
   - `eggetarian`: allows verified vegetarian or egg dishes, blocks meat/seafood.
   - Unknown dietary flags fail closed (rejected).
2. **Allergen Enforcement (`checkAllergenSafety`):**
   - Normalizes aliases (e.g., `milk` / `paneer` / `ghee` / `curd` ↔ `dairy`; `peanut` / `groundnut` / `moongphali` ↔ `peanut`).
   - Scans both `dish.allergens` and `dish.name + description`.
   - If a user has allergens and `dish.allergenVerified === false` with empty allergen metadata, the dish is rejected conservatively.
3. **Prompt-Injection Defense:**
   - Untrusted catalogue text (`restaurant.description`, `dish.description`) is stripped of control tags and instruction-override phrases (`sanitizeUntrustedCatalogueText`) before reaching the LLM or UI.
   - Even if an LLM were tricked into emitting `place_order` or adding an unsafe dish, the agent's confirmation gate and the backend's deterministic guardrails block execution.

---

## 7. Durable Order State Machine

`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` (with `CANCELLED` permitted only from `PLACED`, `ACCEPTED`, or `PREPARING`).

Instead of relying on fragile in-memory `setTimeout` chains or an open browser tab, `syncOrderProgress(orderId)` computes progression deterministically from persisted `Order.placedAt` and `ORDER_STEP_INTERVAL_MS`, inserting missing `OrderStatusEvent` rows inside a transaction on every read or SSE tick.

---

## 8. Engineering Trade-offs & Future Improvements

- **Stateless Legacy Fallback in MCP:** Configured `createMcpHandler(..., { legacy: "stateless" })` so both 2025-era Streamable HTTP clients and 2026-era MCP clients connect without session-affinity issues across horizontal backend instances.
- **Simulated ETA:** Uses Haversine distance with an 18 km/h effective urban speed + 4-minute pickup handoff buffer plus dish preparation time, clearly labeled as simulated.
- **Next Improvements:** Real-time courier webhooks, Redis pub/sub fan-out for multi-instance SSE streams, and persistent shared group-order carts.
