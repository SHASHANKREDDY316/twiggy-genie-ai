import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles,
  ShieldCheck,
  Server,
  MapPin,
  ArrowRight,
  CheckCircle2,
  Cpu,
} from "lucide-react";

const EXAMPLE_PROMPTS = [
  "Order something spicy under ₹300 that arrives within 30 minutes. I'm vegetarian and allergic to peanuts.",
  "Find Jain food under ₹250 without onion or garlic.",
  "Bhai 300 ke andar spicy veg biryani order karna, bina peanuts ke.",
  "Order my usual from last time.",
];

const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

export function LandingPage() {
  return (
    <div className="bg-gradient-to-b from-orange-50/60 via-white to-stone-50">
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1 text-xs font-semibold text-orange-700">
              <Sparkles className="h-3.5 w-3.5" />
              AccioJob India AI Open 2026 • Streamable HTTP MCP Commerce
            </div>
            <h1 className="font-display mt-5 text-4xl font-extrabold tracking-tight text-stone-900 sm:text-5xl lg:text-6xl">
              Order food with AI that{" "}
              <span className="bg-gradient-to-r from-orange-600 to-amber-500 bg-clip-text text-transparent">
                never compromises
              </span>{" "}
              on safety.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-stone-600">
              Twiggy Genie pairs conversational Gemini tool calling with a real
              authenticated Streamable HTTP MCP server. Every allergen, diet,
              budget, and order-confirmation rule is enforced deterministically
              in backend code.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/genie"
                className="inline-flex items-center gap-2 rounded-2xl bg-orange-600 px-6 py-3.5 text-base font-semibold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700"
              >
                Order food with AI
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-2xl border border-stone-300 bg-white px-6 py-3.5 text-base font-semibold text-stone-800 transition hover:bg-stone-100"
              >
                Explore Safe Menus
              </Link>
              <Link
                to="/developer"
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-stone-600 hover:text-orange-600"
              >
                <Server className="h-4 w-4" />
                Connect via MCP
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xl shadow-stone-900/5">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                  Sample Prompts (EN + Hinglish)
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  8 MCP Tools Live
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {EXAMPLE_PROMPTS.map((p, idx) => (
                  <Link
                    key={idx}
                    to={`/genie?prompt=${encodeURIComponent(p)}`}
                    className="block rounded-2xl border border-stone-100 bg-stone-50/80 p-3.5 text-sm text-stone-700 transition hover:border-orange-200 hover:bg-orange-50/60"
                  >
                    &ldquo;{p}&rdquo;
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="border-y border-stone-200/80 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-stone-900">
            How Twiggy Genie Works
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-stone-900">
                1. Conversational MCP Tooling
              </h3>
              <p className="mt-2 text-sm text-stone-600">
                Genie streams live MCP tool traces—searching menus, calculating
                Haversine + prep ETAs, and editing your cart conversationally.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-stone-900">
                2. Deterministic Safety Guardrails
              </h3>
              <p className="mt-2 text-sm text-stone-600">
                Backend code enforces veg, Jain, eggetarian, and normalized
                allergen exclusions, blocks prompt injections, and rejects
                unverified dishes.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-stone-900">
                3. Confirmed Checkout &amp; SSE Tracking
              </h3>
              <p className="mt-2 text-sm text-stone-600">
                Orders require a short-lived cryptographic confirmation ID bound
                to your cart version, then stream live from PLACED to DELIVERED.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-800">
            <MapPin className="h-4 w-4 text-orange-600" />
            Supported Cities
          </div>
          <div className="flex flex-wrap gap-2">
            {CITIES.map((city) => (
              <span
                key={city}
                className="rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1 text-xs font-semibold text-stone-700"
              >
                {city}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
