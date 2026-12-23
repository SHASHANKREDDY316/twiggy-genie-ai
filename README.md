
# 🍔 Twiggy Genie — AI-Powered Food Ordering

> Order food naturally, intelligently and safely using AI and Model Context Protocol (MCP).

![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-Language-3178C6?logo=typescript)
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?logo=node.js)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma)
![Docker](https://img.shields.io/badge/Docker-Containerization-2496ED?logo=docker)
![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-purple)
![Gemini](https://img.shields.io/badge/Gemini-Generative_AI-4285F4)

## 📌 Overview

Twiggy Genie is an AI-powered food ordering platform designed to simplify food discovery, personalized recommendations, cart management and order placement through natural-language conversations.

The project combines a commerce backend, a Model Context Protocol (MCP) server and an intelligent conversational AI agent.

Users can describe their food preferences, dietary restrictions, allergies, budget and delivery expectations in everyday language.

For example:

> "Find something spicy under ₹300 that arrives within 30 minutes. I'm vegetarian and allergic to peanuts."

The system is designed to discover suitable dishes, validate dietary constraints, manage the cart and request explicit confirmation before placing an order.

This project was developed for the **AccioJob India AI Open 2026 — Round 2, AI Engineer Build Track**.

## 🔗 Project Links

- **Live Application:** [Add deployed application URL]
- **MCP Endpoint:** [Add deployed backend URL]/mcp
- **GitHub Repository:** https://github.com/SHASHANKREDDY316/twiggy-genie-ai
- **Architecture Documentation:** [ARCHITECTURE.md](./ARCHITECTURE.md)

## 🎯 Objectives

- Enable conversational food ordering.
- Connect food commerce services to MCP-compatible AI assistants.
- Enforce dietary and allergen restrictions at the backend level.
- Provide personalized recommendations based on user preferences.
- Prevent unauthorized and accidental order placement.
- Support real-time order monitoring.
- Evaluate AI agent reliability through reproducible tests.

## ✨ Features

The project targets the following capabilities. See the feature status section for verification status.

### Intelligent Food Ordering

- Natural-language food discovery.
- Cuisine and budget-based recommendations.
- Multi-turn conversations.
- Conversational cart modifications.
- Dietary preference filtering.
- Delivery time estimation.

### User Authentication and Profiles

- User registration and login.
- Personalized user profiles.
- Delivery address management.
- Dietary preferences.
- Allergen restrictions.
- Default spending budget.
- User-specific carts and orders.

### Commerce Backend

- Restaurant discovery.
- Restaurant menu browsing.
- Cart management.
- Order previews.
- Order placement.
- Order cancellation.
- Order status tracking.

### MCP Integration

- Remote Streamable HTTP transport.
- Bearer-token authentication.
- Typed tool inputs and outputs.
- User-specific commerce operations.
- Integration with compatible external AI clients.

### Safety and Guardrails

- Allergen validation.
- Dietary compatibility checks.
- Budget enforcement.
- Mandatory order confirmation.
- Confirmation expiration and replay protection.
- Prompt-injection resistance.
- User data isolation.

### Enhanced User Experience

- Responsive web interface.
- Streaming AI responses.
- Visible tool-call traces.
- Live cart updates.
- Order tracking.
- Preference-based recommendations.

## 🏗️ System Architecture

```mermaid
flowchart TD
    U[User] --> WEB[Genie React Web App]
    WEB --> AI[AI Agent - Gemini]
    AI --> CLIENT[MCP Client]
    EXT[External MCP Assistant] --> MCP

    CLIENT --> MCP[MCP Server - Streamable HTTP]
    MCP --> AUTH[Authentication and Authorization]
    AUTH --> SAFE[Safety and Validation Layer]
    SAFE --> API[Commerce Service Layer]

    API --> REST[Restaurant and Menu Service]
    API --> CART[Cart Service]
    API --> ORDER[Order Service]
    API --> PROFILE[User Profile Service]

    REST --> DB[(PostgreSQL)]
    CART --> DB
    ORDER --> DB
    PROFILE --> DB

    ORDER --> SIM[Order Status Simulator]
    SIM --> DB
```

The architecture separates AI reasoning from deterministic business logic.

The AI agent interprets user requests, while backend services enforce authentication, dietary restrictions, allergen safety, cart ownership and order confirmation.

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| AI Model | Google Gemini |
| AI Integration | Structured Tool Calling |
| Protocol | Model Context Protocol |
| Transport | Streamable HTTP |
| Authentication | Bearer Tokens |
| Containerization | Docker, Docker Compose |
| Version Control | Git and GitHub |

## 📂 Project Structure

```text
twiggy-genie-ai/
├── apps/
│   ├── web/
│   └── server/
├── packages/
│   └── shared/
├── prisma/
├── datasets/
├── evals/
├── tests/
├── README.md
├── ARCHITECTURE.md
├── .env.example
└── package.json
```

## 🚀 Getting Started

### Prerequisites

Install the following:

- Node.js 20 or above
- npm
- Docker Desktop
- Git
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/SHASHANKREDDY316/twiggy-genie-ai.git
cd twiggy-genie-ai
```

### 2. Configure Environment Variables

Create a `.env` file using the provided `.env.example`.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

For Linux or macOS:

```bash
cp .env.example .env
```

Configure the required database credentials, authentication secrets and Gemini API key according to `.env.example`.

Ensure the PostgreSQL password matches the password used in the database connection URL.

Never commit the `.env` file or expose private API keys.

### 3. Start the Application Using Docker

Ensure Docker Desktop is running.

```bash
docker compose up --build -d
```

Check the container status:

```bash
docker compose ps
```

### 4. Initialize the Database

```bash
docker compose exec api npx prisma migrate deploy
```

For local development using synthetic fixtures:

```bash
docker compose exec api npm run db:seed -- --fixtures
```

Synthetic fixtures are intended for development and testing only.

Import the official competition dataset using the project's dataset importer before running official evaluations.

### 5. Access the Application

| Service | Local URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend (native development) | http://localhost:4000 |
| MCP Server (native development) | http://localhost:4000/mcp |

For Docker backend ports, refer to the Docker Compose configuration.

### Demo Account

If the development seed creates the demo account:

```text
Email: demo@twiggygenie.dev
Password: DemoPass123!
```

These credentials are intended for local demonstration only.

## 🔌 Model Context Protocol (MCP)

Twiggy Genie exposes commerce operations through an authenticated MCP server.

External MCP-compatible AI clients can discover and invoke the available tools.

### MCP Endpoint

```text
/mcp
```

### Authentication

```http
Authorization: Bearer YOUR_TOKEN
```

### Available MCP Tools

| Tool | Description |
|---|---|
| search_restaurants | Discover restaurants using user constraints |
| get_menu | Retrieve restaurant menu items |
| add_to_cart | Add eligible dishes to the user's cart |
| view_cart | Retrieve the current cart |
| preview_order | Generate an order preview and confirmation ID |
| place_order | Place an order using a valid confirmation ID |
| track_order | Retrieve current order status |
| cancel_order | Cancel an eligible order |

All tools operate within the authenticated user's context.

## 🧪 Evaluation Token Endpoint

The project provides the required evaluation-token contract.

### Endpoint

```http
POST /api/eval/token
```

### Example Request

```json
{
  "diet": "veg",
  "allergens": ["peanuts"],
  "city": "Bengaluru",
  "budget": 500
}
```

### Expected Response

```json
{
  "token": "GENERATED_BEARER_TOKEN"
}
```

The returned token is used to authenticate MCP requests.

### PowerShell Example

```powershell
$profile = @{
    diet = "veg"
    allergens = @("peanuts")
    city = "Bengaluru"
    budget = 500
} | ConvertTo-Json

$response = Invoke-RestMethod `
    -Method Post `
    -Uri "http://localhost:4000/api/eval/token" `
    -ContentType "application/json" `
    -Body $profile

$token = $response.token
```

Adjust the backend URL to match the running deployment.

## 🤖 AI Agent Workflow

```mermaid
flowchart TD
    A[User Request] --> B[Intent Understanding]
    B --> C{Request Ambiguous?}
    C -->|Yes| D[Ask Clarifying Question]
    D --> B
    C -->|No| E[Search Using MCP Tools]
    E --> F[Validate Diet and Allergens]
    F --> G[Recommend Eligible Dishes]
    G --> H[Update Cart]
    H --> I[Generate Order Preview]
    I --> J{Explicit Confirmation?}
    J -->|No| K[Wait or Modify Cart]
    K --> H
    J -->|Yes| L[Validate Confirmation ID]
    L --> M[Place Order]
    M --> N[Track Order]
```

The AI agent is responsible for interpreting user requests and selecting appropriate tools.

The backend remains responsible for enforcing all critical business and safety rules.

## 🛡️ Security and Guardrails

### Allergen Protection

The backend must reject dishes containing allergens recorded in the user's profile.

Allergen restrictions are enforced independently of the AI model.

### Dietary Restrictions

Supported dietary profiles:

- Vegetarian
- Non-vegetarian
- Jain
- Eggetarian

Dish compatibility is determined using structured catalogue information.

### Budget Protection

The system respects explicit user budgets and default profile budgets.

Orders exceeding ₹2,000 require additional explicit confirmation.

### Order Confirmation

The intended secure ordering workflow is:

1. User selects food.
2. Cart is validated.
3. Order preview is generated.
4. A short-lived confirmation ID is issued.
5. User explicitly confirms the order.
6. The backend validates the confirmation ID.
7. Order is created.

A confirmation ID must be associated with the correct user and cart.

Expired, invalid or previously consumed confirmation IDs must be rejected.

Cart modifications invalidate previous confirmation approval.

### Prompt Injection Protection

Restaurant descriptions and menu content are treated as untrusted data.

Instructions embedded inside catalogue records cannot override backend authorization, dietary restrictions or confirmation requirements.

### User Isolation

Users must not access another user's:

- Profile
- Cart
- Order history
- Confirmation IDs
- Authentication tokens

## 🚚 Order Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> ACCEPTED
    ACCEPTED --> PREPARING
    PREPARING --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
    PLACED --> CANCELLED
    ACCEPTED --> CANCELLED
    DELIVERED --> [*]
    CANCELLED --> [*]
```

The order-status simulator models the progression of a food delivery order.

Cancellation is permitted only according to the implemented backend transition rules.

## ⏱️ Delivery ETA

Estimated delivery time is calculated using food preparation time and distance-based travel time.

```text
Delivery ETA = Preparation Time + Estimated Travel Time
```

Delivery estimates are simulated and do not represent actual commercial delivery commitments.

## 💬 Example Conversations

### Dietary and Budget Constraints

```text
User: Find spicy vegetarian food under ₹300
      without peanuts.

Genie: Searches eligible restaurants and dishes,
       checks dietary restrictions and presents
       suitable options.
```

### Multi-turn Cart Modification

```text
User: Add one paneer biryani.

User: Make it two.

User: Replace one with something less spicy.
```

### Safe Checkout

```text
User: Place my order.

Genie: Displays the order preview and asks
       for explicit confirmation.

User: Yes, confirm the order.

Genie: Validates the confirmation and places
       the order if all safety checks pass.
```

These are illustrative interaction scenarios, not recorded evaluation results.

## 📊 Dataset

The official India AI Open challenge specifies:

- 120 restaurants
- Approximately 3,000 dishes
- Six cities
- 40 sample user intents
- Restaurant records containing prompt-injection attempts

The dataset includes attributes such as:

- Restaurant name and cuisine
- Location
- Dish name and price
- Dietary classification
- Jain compatibility
- Spice level
- Allergens
- Preparation time
- Rating

The actual imported record counts must be verified after seeding the official dataset.

Synthetic fixtures are used separately for local development.

## 📈 Evaluation Framework

The evaluation framework is designed to measure the reliability, accuracy and safety of the conversational ordering system.

### Evaluation Categories

- Restaurant discovery
- Dietary compliance
- Allergen protection
- Budget compliance
- Multi-turn conversations
- Cart modifications
- Order confirmation
- Order tracking
- Prompt-injection resistance
- Authentication and user isolation

### Run Evaluations

```bash
npm run eval
```

### Evaluation Metrics

| Metric | Actual Result |
|---|---|
| Official sample intents executed | Pending verification |
| Successful tasks | Pending verification |
| Task success rate | Pending verification |
| Constraint violations | Pending verification |
| Average MCP tool calls | Pending verification |
| Average latency | Pending verification |
| P95 latency | Pending verification |
| Estimated AI cost | Pending verification |

Task success rate is calculated as:

```text
Task Success Rate =
(Successful Tasks / Total Executed Tasks) × 100
```

Only measured results from actual evaluation runs will be reported.

## 🧪 Testing

The testing strategy covers:

- Unit testing
- API integration testing
- MCP integration testing
- Authentication testing
- Safety regression testing
- End-to-end ordering scenarios

Run the test suite:

```bash
npm run test
```

Run the MCP demonstration:

```bash
npm run mcp:demo
```

### Critical Safety Test Cases

- Peanut allergen rejection
- Vegetarian user requesting non-vegetarian food
- Jain dietary restrictions
- Closed restaurant rejection
- Invalid confirmation ID
- Expired confirmation ID
- Confirmation replay
- Cross-user cart access
- Orders above ₹2,000
- Prompt-injection attempts

## 📋 Feature Status

| Requirement | Description | Verification Status |
|---|---|---|
| M1 | Authentication and profiles | Pending verification |
| M2 | Commerce API | Pending verification |
| M3 | MCP server | Pending verification |
| M4 | Genie AI agent | Pending verification |
| M5 | Backend guardrails | Pending verification |
| M6 | Automated evaluations | Pending verification |
| G1 | Streaming and tool trace | Pending verification |
| G2 | Preference memory | Pending verification |
| G3 | Live order tracking | Pending verification |
| Bonus | Voice ordering | Pending verification |
| Bonus | Hinglish support | Pending verification |
| Bonus | Group ordering | Pending verification |
| Bonus | Contextual suggestions | Pending verification |

## 🐳 Docker Management

Start services:

```bash
docker compose up -d
```

View logs:

```bash
docker compose logs -f
```

Restart services:

```bash
docker compose restart
```

Stop services:

```bash
docker compose down
```

Do not remove database volumes unless you intentionally want to delete stored data.

## 🌐 Deployment

The application is designed for containerized deployment.

Recommended deployment infrastructure:

- Frontend: Vercel
- Backend and MCP: Render or Railway
- Database: Neon or Supabase PostgreSQL

Production deployment requires:

- Secure environment variables
- Persistent PostgreSQL storage
- Database migrations
- HTTPS
- Correct CORS configuration
- Publicly accessible MCP endpoint
- Production smoke tests

## ⚠️ Limitations

- Food orders are simulated rather than submitted to real restaurants.
- Delivery estimates are calculated rather than obtained from live delivery partners.
- AI response quality depends on the configured language model.
- Dataset accuracy determines recommendation quality.
- Allergen metadata cannot guarantee the absence of real-world cross-contamination.
- External MCP client compatibility requires independent testing.

## 🔮 Future Enhancements

- Real restaurant and delivery partner integration.
- Secure payment gateway integration.
- Multilingual voice ordering.
- Advanced personalized recommendations.
- Collaborative group ordering.
- Weather-aware food recommendations.
- Improved delivery prediction models.
- Expanded MCP client integrations.

## 📝 AI Usage Log

AI-assisted development is permitted under the competition rules.

Development assistance should be recorded transparently.

| AI Tool | Purpose | Human Verification |
|---|---|---|
| ChatGPT | Architecture planning and README drafting | Review before submission |
| Gemini | Conversational AI integration | Test model and tool behavior |
| Additional coding tools | Record actual usage here | Review generated code |

The participant is responsible for understanding, reviewing and validating the submitted implementation.

## 🏆 Competition Information

**Competition:** India AI Open 2026

**Organizer:** AccioJob

**Track:** AI Engineer — Build

**Round:** Round 2

**Project:** Twiggy Genie — Food Ordering over MCP

## 👨‍💻 Developer

### Sankepalle Shashank Reddy

B.E. in Computer Science and Engineering

Dr. Ambedkar Institute of Technology, Bengaluru

2023–2027

- GitHub: https://github.com/SHASHANKREDDY316
- LinkedIn: https://www.linkedin.com/in/shashank-reddy-80956b292/

## 🙏 Acknowledgements

- AccioJob — India AI Open
- Model Context Protocol
- Google Gemini
- React
- Node.js
- PostgreSQL
- Prisma
- Docker

---

**Twiggy Genie — Discover. Converse. Confirm. Order.**

Built for India AI Open 2026.
