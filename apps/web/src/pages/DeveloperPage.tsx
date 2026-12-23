import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Server, KeyRound, Activity, Copy, Check } from "lucide-react";
import { apiFetch } from "../services/api";

const MCP_TOOLS = [
  { name: "search_restaurants", desc: "Filter open restaurants & safe dishes by city, diet, allergens, price, rating, and ETA." },
  { name: "get_menu", desc: "Retrieve restaurant menu with deterministic user eligibility & prep times." },
  { name: "add_to_cart", desc: "Add dish to authenticated user's cart after backend safety & availability checks." },
  { name: "view_cart", desc: "Inspect active cart, totals, delivery fee, ETA, and policy warnings." },
  { name: "preview_order", desc: "Compute final totals & issue cryptographic confirmation_id bound to cart version." },
  { name: "place_order", desc: "Atomically consume confirmation_id and create order inside transaction." },
  { name: "track_order", desc: "Retrieve durable order status timeline and simulated ETA." },
  { name: "cancel_order", desc: "Cancel eligible orders (PLACED, ACCEPTED, PREPARING) per state machine." },
];

export function DeveloperPage() {
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: health } = useQuery<Record<string, unknown>>({
    queryKey: ["health"],
    queryFn: () => apiFetch("/health"),
    refetchInterval: 15000,
  });

  const generateTestToken = async () => {
    const res = await apiFetch<{ token: string }>("/api/eval/token", {
      method: "POST",
      body: JSON.stringify({
        diet: "veg",
        allergens: ["peanuts"],
        city: "Bengaluru",
        budget: 500,
      }),
    });
    setIssuedToken(res.token);
    setCopied(false);
  };

  const copyToken = async () => {
    if (!issuedToken) return;
    await navigator.clipboard.writeText(issuedToken);
    setCopied(true);
  };

  const baseUrl = import.meta.env.VITE_API_BASE_URL || window.location.origin;
  const mcpEndpoint = `${baseUrl}/mcp`;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-orange-100 bg-gradient-to-r from-violet-50/90 via-rose-50/75 to-amber-50/85 p-6 shadow-sm backdrop-blur-md">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/80 px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-700">
            <Server className="h-3.5 w-3.5" />
            Streamable HTTP MCP Server
          </div>
          <h1 className="font-display mt-2 text-2xl font-bold text-stone-900">
            Twiggy Genie Developer &amp; MCP Docs
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Endpoint: <code className="rounded-lg border border-orange-200/60 bg-white/80 px-2.5 py-0.5 font-mono text-xs text-stone-800">{mcpEndpoint}</code>
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs shadow-2xs">
          <Activity className="h-4 w-4 text-emerald-600" />
          <span className="font-semibold text-emerald-950">
            API: {String(health?.status ?? "checking...")}
          </span>
          {health?.catalogue ? (
            <span className="text-emerald-700">
              • {String((health.catalogue as any).restaurants)} restaurants /{" "}
              {String((health.catalogue as any).dishes)} dishes
            </span>
          ) : null}
        </div>
      </div>

      {/* Eval Token Generator */}
      <div className="rounded-3xl border border-orange-100 bg-white/90 p-6 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-stone-900">
              Evaluation Bearer Token (<code>POST /api/eval/token</code>)
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Creates an isolated test user with persisted profile and returns a
              Bearer token accepted by <code>/mcp</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={generateTestToken}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition hover:brightness-105"
          >
            <KeyRound className="h-4 w-4" />
            Generate Isolated Eval Token
          </button>
        </div>

        {issuedToken && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-mono text-xs text-emerald-900">
            <span className="truncate">Authorization: Bearer {issuedToken}</span>
            <button
              type="button"
              onClick={copyToken}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-sans font-semibold text-emerald-800 shadow-2xs"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}

        <pre className="mt-4 overflow-x-auto rounded-2xl border border-violet-500/20 bg-stone-900 p-4 text-xs text-amber-50">
{`import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const transport = new StreamableHTTPClientTransport(new URL("${mcpEndpoint}"), {
  requestInit: { headers: { Authorization: "Bearer YOUR_TOKEN" } }
});
const client = new Client({ name: "external-assistant", version: "1.0.0" });
await client.connect(transport);
const { tools } = await client.listTools();`}
        </pre>
      </div>

      {/* Tools Table */}
      <div className="overflow-hidden rounded-3xl border border-orange-100 bg-white/90 shadow-sm backdrop-blur-md">
        <div className="border-b border-orange-100 bg-gradient-to-r from-orange-50/70 to-rose-50/60 px-6 py-4">
          <h2 className="font-display text-lg font-bold text-stone-900">
            Exposed MCP Tools (8 Required)
          </h2>
        </div>
        <div className="divide-y divide-orange-100/70">
          {MCP_TOOLS.map((t) => (
            <div
              key={t.name}
              className="flex flex-col gap-1 px-6 py-3.5 transition hover:bg-orange-50/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <code className="inline-block w-fit rounded-lg bg-violet-50 px-2.5 py-1 font-mono text-xs font-bold text-violet-700">
                {t.name}
              </code>
              <span className="text-xs text-stone-600">{t.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
