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
  Globe2,
  Mic,
  ShoppingBag,
  Clock,
  Lock,
  BookOpen,
  UtensilsCrossed,
} from "lucide-react";

const EXAMPLE_PROMPTS = [
  {
    tag: "English • Safety + Budget + ETA",
    prompt:
      "Order something spicy under ₹300 that arrives within 30 minutes. I'm vegetarian and allergic to peanuts.",
  },
  {
    tag: "Chinese & Desserts",
    prompt: "Show spicy Chinese noodles or eggless chocolate desserts under ₹300",
  },
  {
    tag: "French & Ice Cream",
    prompt: "Show French pastries and fruit sorbet or ice cream",
  },
  {
    tag: "Hinglish",
    prompt: "Bhai 300 ke andar spicy veg biryani order karna, bina peanuts ke.",
  },
  {
    tag: "Hindi (हिन्दी)",
    prompt: "मुझे कुछ मीठा, गुलाब जामुन या आइसक्रीम दिखाओ",
  },
  {
    tag: "French (Français)",
    prompt: "Je veux un dessert français sans arachides sous ₹300",
  },
];

const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

const QUICK_GUIDE_STEPS = [
  {
    step: "01",
    title: "Zero-Login Instant Session",
    desc: "Open Genie AI or Explore immediately—an isolated user profile & MCP Bearer token is created automatically. Customize diet (Veg, Non-Veg, Jain, Eggetarian), allergens, city, and budget anytime in Profile.",
    link: "/profile",
    cta: "Open Profile",
  },
  {
    step: "02",
    title: "Ask Genie in Any Language",
    desc: "Type or speak (Voice mic) in English, Hinglish, Hindi, Kannada, Tamil, Telugu, or French. Watch every live MCP tool call (search_restaurants, get_menu, add_to_cart) execute transparently.",
    link: "/genie",
    cta: "Open Genie AI",
  },
  {
    step: "03",
    title: "Browse All Categories & Cities",
    desc: "Use Restaurant Explorer to filter by Chinese, French, Italian, Sweets, Ice Cream, Desserts, Street Food, Healthy, Biryani, Jain, price, rating, and simulated ETA.",
    link: "/explore",
    cta: "Open Explore",
  },
  {
    step: "04",
    title: "Preview, Confirm & Live Track",
    desc: "Every order generates a cryptographic confirmation_id bound to your cart version (plus extra confirmation above ₹2,000), then streams live from PLACED to DELIVERED via SSE.",
    link: "/orders",
    cta: "View Orders",
  },
];

const FEATURE_MATRIX = [
  {
    icon: ShieldCheck,
    title: "Deterministic Diet & Allergen Guards",
    desc: "Veg, Jain (no onion/garlic/root veg), Eggetarian, and normalized allergen aliases (peanut/groundnut, milk/dairy/paneer) enforced in backend code.",
  },
  {
    icon: Lock,
    title: "Prompt-Injection & Replay Defense",
    desc: "Malicious restaurant text is sanitized; orders cannot bypass preview_order or replay consumed confirmation_id tokens.",
  },
  {
    icon: Server,
    title: "Authenticated Streamable HTTP MCP",
    desc: "External AI assistants connect to /mcp with Bearer tokens from POST /api/eval/token and invoke the exact 8 tools.",
  },
  {
    icon: Globe2,
    title: "Multilingual & Hinglish Ordering",
    desc: "Understands English, Hinglish, Hindi, regional Indian languages, and French while translating searches cleanly to catalogue items.",
  },
  {
    icon: Mic,
    title: "Voice Input & Spoken Replies",
    desc: "Browser SpeechRecognition across EN-IN, HI-IN, KN-IN, TA-IN, TE-IN, and FR-FR with optional text-to-speech playback.",
  },
  {
    icon: Clock,
    title: "Durable Order Simulator & SSE",
    desc: "Orders persist transitions (PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED) and support valid cancellations.",
  },
  {
    icon: ShoppingBag,
    title: "Multi-Turn Cart & Usuals Memory",
    desc: "Conversational edits ('Make it two', 'Order my usual') backed by versioned PostgreSQL carts and OrderHistory.",
  },
  {
    icon: UtensilsCrossed,
    title: "Every Food Category Covered",
    desc: "Indian, Chinese, French, Italian, Mexican, Street Food, Healthy Bowls, Sweets/Mithai, Ice Cream, Cakes & Beverages.",
  },
];

export function LandingPage() {
  return (
    <div className="bg-gradient-to-b from-orange-50/60 via-white to-stone-50">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pb-14 pt-12 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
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
              Twiggy Genie pairs multilingual Gemini tool calling with a real
              authenticated Streamable HTTP MCP server. No login required—jump
              straight in to explore every cuisine and test every guardrail.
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
                Explore All Categories
              </Link>
              <Link
                to="/developer"
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-stone-600 hover:text-orange-600"
              >
                <Server className="h-4 w-4" />
                MCP / Eval Docs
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
                  Click Any Prompt to Try Now
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Any Language
                </span>
              </div>
              <div className="mt-4 space-y-2.5">
                {EXAMPLE_PROMPTS.map((item, idx) => (
                  <Link
                    key={idx}
                    to={`/genie?prompt=${encodeURIComponent(item.prompt)}`}
                    className="block rounded-2xl border border-stone-100 bg-stone-50/80 p-3 transition hover:border-orange-200 hover:bg-orange-50/60"
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-orange-600">
                      {item.tag}
                    </span>
                    <span className="mt-0.5 block text-sm text-stone-800">
                      &ldquo;{item.prompt}&rdquo;
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Quick User Guide */}
      <section className="border-y border-stone-200/80 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-600">
            <BookOpen className="h-4 w-4" />
            Quick Guide — How to Use Twiggy Genie
          </div>
          <h2 className="font-display mt-2 text-2xl font-bold text-stone-900 sm:text-3xl">
            From prompt to confirmed delivery in 4 steps
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {QUICK_GUIDE_STEPS.map((s) => (
              <div
                key={s.step}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-stone-50/70 p-5"
              >
                <div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-orange-600 font-mono text-xs font-bold text-white">
                    {s.step}
                  </span>
                  <h3 className="mt-3 font-display text-base font-bold text-stone-900">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-stone-600">
                    {s.desc}
                  </p>
                </div>
                <Link
                  to={s.link}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline"
                >
                  {s.cta} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* All Features Overview */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-600">
          <Cpu className="h-4 w-4" />
          Platform Capabilities
        </div>
        <h2 className="font-display mt-2 text-2xl font-bold text-stone-900 sm:text-3xl">
          Everything Built &amp; Ready to Evaluate
        </h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_MATRIX.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-3 font-display text-sm font-bold text-stone-900">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Supported Cities + Architecture Note */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-800">
            <MapPin className="h-4 w-4 text-orange-600" />
            Supported Cities &amp; Multi-Cuisine Coverage
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {CITIES.map((city) => (
              <span
                key={city}
                className="rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1 text-xs font-semibold text-stone-700"
              >
                {city}
              </span>
            ))}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              8 MCP Tools Live
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
