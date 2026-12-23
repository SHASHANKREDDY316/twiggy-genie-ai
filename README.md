# Twiggy Genie

**Twiggy Genie** is an intelligent food-ordering platform built for the **AccioJob India AI Open 2026 (Round 2 — AI Engineer Build)**. It combines a deterministic PostgreSQL commerce backend, an authenticated Streamable HTTP Model Context Protocol (MCP) server at `/mcp`, a conversational Gemini tool-calling AI agent, and a modern React web interface.

---

## Live Deployment & Repository Status

- **Repository:** `https://github.com/SHASHANKREDDY316/twiggy-genie-ai` *(local workspace ready; awaiting remote push authorization)*
- **Frontend URL:** *(Pending Vercel deployment — see Deployment Guide below)*
- **Backend / Health URL:** *(Pending Render/Railway deployment)*
- **Public MCP Endpoint:** *(Pending deployment — `https://YOUR_BACKEND_DOMAIN/mcp`)*

> **Honesty & Verification Note:** Never assume a deployment or evaluation metric is live until executed against a provisioned PostgreSQL database and live host. See **Feature Completion Status** below for exact Implemented vs. Tested vs. Deployed state.

---

## Problem Statement

Natural-language food ordering fails in production when LLM assistants hallucinate menus, leak allergens, skip confirmation gates, or bypass price and inventory rules. Twiggy Genie solves this by placing **all dietary, allergen, budget, confirmation, and state-transition guarantees in deterministic backend code** shared identically between the REST Commerce API and the `/mcp` server.

---

## Architecture Summary

```text
User / External AI Assistant
            |
            v
      Genie Web App (React + Vite + Tailwind + TanStack Query + Zustand)
            |
            v
      Genie AI Agent (@google/genai Interactions API + Confirmation Gate)
            |
            v
     MCP Client Adapter (@modelcontextprotocol/client StreamableHTTPClientTransport)
            |
            v
     Twiggy MCP Server (/mcp — @modelcontextprotocol/server + Bearer Auth)
            |
            v
   Shared Commerce Service & Deterministic Guardrails (Node.js + Express + Zod)
            |
            v
       PostgreSQL (Prisma ORM — Integer Paise Pricing & Transactional Locking)
```

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, TanStack Query, Zustand, Lucide Icons
- **Backend:** Node.js, TypeScript, Express 5, Zod v4, Prisma ORM 6.19, PostgreSQL
- **MCP:** Official `@modelcontextprotocol/server` (2.6.0), `@modelcontextprotocol/express` (2.0.3), `@modelcontextprotocol/node` (2.1.3), `@modelcontextprotocol/client` (2.6.0) — genuine Streamable HTTP transport
- **AI:** `@google/genai` (3.12.0) targeting `gemini-4-hydrogen` with structured tool calling and SSE streaming
- **Testing & Evals:** Vitest, Supertest, automated adversarial & intent evaluation suite (`npm run eval`)

---

## Prerequisites

- Node.js `>= 20` (tested on `v25.2.1`)
- PostgreSQL `>= 15` (local, Docker, Neon, or Supabase)
- Google Gemini API key (`GEMINI_API_KEY`)

---

## Local Setup

1. **Install dependencies**

```bash
cd twiggy-genie-ai
npm install
```

2. **Configure environment variables**

```bash
cp .env.example .env
```

Edit `.env` with your `DATABASE_URL`, `GEMINI_API_KEY`, and strong random `JWT_SECRET` / `COOKIE_SECRET`.

3. **Generate Prisma client & apply schema**

```bash
npm run db:generate
npx prisma migrate deploy --schema=prisma/schema.prisma
```

4. **Import Official Competition Dataset**

Place the official competition JSON/CSV files (120 restaurants, ~3,000 dishes, 40 intents) in `./datasets/` and run:

```bash
npm run dataset:import
```

*(For local testing before placing official dataset files, seed disposable synthetic test fixtures with `npm run db:seed -- --fixtures`.)*

5. **Run Backend & Frontend**

```bash
npm run dev:server   # Starts API + MCP server on http://localhost:4000
npm run dev:web      # Starts Vite dev server on http://localhost:5173
```

---

## Evaluator & User Session Access

The web app automatically provisions an isolated session via `POST /api/eval/token` on first visit (no login wall for evaluators), while `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, and `Authorization: Bearer` tokens remain enforced for all user/MCP isolation.

For direct backend login testing (`prisma/seed.ts`):
- **Email:** `demo@twiggygenie.dev`
- **Password:** `DemoPass123!`
- **Profile:** `veg`, allergens `["peanuts"]`, city `Bengaluru`, default budget `₹500`

---

## MCP Server & Tools (`/mcp`)

The MCP server uses official Streamable HTTP transport (`createMcpHandler` + `toNodeHandler` + `requireBearerAuth`) and exposes **exactly eight tools**:

| Tool Name | Purpose | Key Guardrails |
|---|---|---|
| `search_restaurants` | Search eligible restaurants & dishes | Enforces user diet, merged allergens, open status, price, rating, simulated ETA |
| `get_menu` | Retrieve restaurant menu & eligibility | Marks dish compatibility, prep time, allergen verification |
| `add_to_cart` | Add dish to authenticated user's cart | Hard blocks closed restaurants, unavailable items, diet/allergen violations |
| `view_cart` | Inspect active cart & warnings | Recomputes live integer-paise totals & budget warnings |
| `preview_order` | Generate itemized preview & `confirmation_id` | Binds cryptographic token to `userId`, `cartId`, `cartVersion`, fingerprint, TTL |
| `place_order` | Atomically place order | Validates unconsumed/unexpired confirmation, cart version, high-value (> ₹2,000) gate |
| `track_order` | Track order progress & history | Ownership check + durable `placedAt`-based status progression |
| `cancel_order` | Cancel eligible orders | Permits cancellation only in `PLACED`, `ACCEPTED`, `PREPARING` |

### Evaluation Bearer Token (`POST /api/eval/token`)

```bash
curl -X POST http://localhost:4000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'
```

Response:
```json
{ "token": "tg_eval_..." }
```

### Connecting with an External MCP Client

```ts
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const transport = new StreamableHTTPClientTransport(
  new URL("http://localhost:4000/mcp"),
  {
    requestInit: {
      headers: { Authorization: "Bearer YOUR_EVAL_OR_USER_TOKEN" },
    },
  },
);
const client = new Client({ name: "external-assistant", version: "1.0.0" });
await client.connect(transport);
const tools = await client.listTools();
```

Run the bundled end-to-end MCP client verification script:

```bash
npm run mcp:demo
```

---

## Automated Testing & Evaluations

```bash
npm run typecheck          # TypeScript checks across shared, server, and web
npm run lint               # ESLint across all workspaces and tests
npm run build              # Production build of shared, server, and web
npm run test:unit          # Unit tests (guardrails, money, ETA, state machine, importer)
npm run test:integration   # End-to-end API + Streamable HTTP MCP client tests (requires DATABASE_URL)
npm run test:security      # Cross-user isolation, replay, high-value, prompt injection tests (requires DATABASE_URL)
npm run test:e2e           # Playwright end-to-end browser verification (requires Playwright)
npm run eval               # Runs official intents (if present in datasets/) + 15 adversarial safety cases
```

Evaluation outputs are written to `evals/results/eval-report.json` and `evals/results/eval-report.md`.

---

## Feature Completion Status

| Requirement | Status | Notes |
|---|---|---|
| M1 Auth & `/api/eval/token` | Implemented | Unit/typecheck verified; integration awaiting live Postgres `DATABASE_URL` |
| M2 Commerce API & ETA Simulator | Implemented | Integer paise pricing, Haversine + prep ETA, durable lifecycle |
| M3 Streamable HTTP `/mcp` Server | Implemented | Official `@modelcontextprotocol/server` v2.6.0, 8 exact tools |
| M4 Genie AI Agent | Implemented | `@google/genai` Interactions API + SSE streaming + confirmation gate |
| M5 Deterministic Guardrails | Implemented & Unit Tested | Veg/Jain/Eggetarian, allergen aliases, unverified conservative block, prompt injection stripping |
| M6 Automated Evaluations | Implemented | 15 adversarial cases + automatic loader for 40 official intents |
| E2E Browser Tests | Tested (Desktop + Mobile) | Playwright suite in `tests/e2e/twiggy-genie.spec.ts` passing against seeded DB |
| G1 Streaming & Tool Trace | Implemented | Real MCP call start/result/duration streaming |
| G2 Preference Memory ("usual") | Implemented | Backed by `OrderHistory` table |
| G3 Live Order Tracking (SSE) | Implemented | Durable progression + `/api/orders/:id/stream` |
| Bonus A Hinglish & Multilingual | Implemented | Prompted & supported across Genie agent + voice language selector |
| Bonus B Voice Ordering | Implemented | Browser `SpeechRecognition` + optional `speechSynthesis` with graceful fallback |
| Official Dataset Import | Ready / Awaiting Files | Official JSON/CSV files not yet placed in `datasets/`; Supabase seeded with 24 fixture restaurants & 73 dishes |
| Cloud Deployment | Ready (`vercel.json` + `api/index.mjs`) | Single-origin Vercel + Supabase configured; awaiting `vercel --prod` + env vars |

---

## Security Considerations

- Passwords hashed with `bcryptjs`; bearer tokens stored as SHA-256 hashes in `ApiToken`.
- HttpOnly cookies (`SameSite=Lax` in dev, `SameSite=None; Secure` in prod) for browser sessions.
- MCP requests never accept `userId` from tool inputs; identity is always derived from `ctx.authInfo.clientId`.
- Restaurant descriptions and dish text are sanitized and treated as untrusted data, never elevated to system instructions.
- Orders exceeding ₹2,000 require explicit high-value confirmation in both the agent and backend transaction.

---

## AI Usage Log

This project was built by solo participant **SHASHANKREDDY316** with AI engineering assistance (Antigravity / Gemini) for monorepo scaffolding, TypeScript implementation, test authoring, and documentation, with all architectural boundaries, safety invariants, and verification scripts explicitly reviewed.

---

## Deployment Guide

### Option A — Unified Vercel + Supabase (Recommended)
1. **PostgreSQL (Supabase):** Provision a PostgreSQL instance, run `npx prisma migrate deploy`, and run `npm run dataset:import` (or `npm run db:seed -- --fixtures`).
2. **Vercel (`vercel.json` + `api/index.mjs`):**
   - Serves both `apps/web/dist` (Vite SPA) and `apps/server` (`/api/*`, `/mcp`, `/health`) under one HTTPS origin.
   - Set production env vars (`DATABASE_URL`, `GEMINI_API_KEY`, `JWT_SECRET`, `COOKIE_SECRET`) and run `npx vercel --prod`.

### Option B — Split Hosting (Render/Railway + Vercel)
1. **PostgreSQL (Neon or Supabase):** Provision PostgreSQL, copy `DATABASE_URL`, run `npx prisma migrate deploy`, then `npm run dataset:import`.
2. **Backend + MCP (Render or Railway):**
   - Build command: `npm install && npm run db:generate && npm --workspace=@twiggy/shared run build && npm --workspace=@twiggy/server run build`
   - Start command: `npm --workspace=@twiggy/server run start`
   - Env vars: `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECRET`, `GEMINI_API_KEY`, `FRONTEND_ORIGIN=https://YOUR_FRONTEND_DOMAIN`, `NODE_ENV=production`
3. **Frontend (Vercel):**
   - Build command: `npm --workspace=@twiggy/shared run build && npm --workspace=@twiggy/web run build`
   - Env vars: `VITE_API_BASE_URL=https://YOUR_BACKEND_DOMAIN`
