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
    badgeClass: "bg-orange-100 text-orange-800",
    prompt:
      "Order something spicy under ₹300 that arrives within 30 minutes. I'm vegetarian and allergic to peanuts.",
  },
  {
    tag: "Chinese & Desserts",
    badgeClass: "bg-rose-100 text-rose-800",
    prompt: "Show spicy Chinese noodles or eggless chocolate desserts under ₹300",
  },
  {
    tag: "French & Ice Cream",
    badgeClass: "bg-violet-100 text-violet-800",
    prompt: "Show French pastries and fruit sorbet or ice cream",
  },
  {
    tag: "Hinglish",
    badgeClass: "bg-amber-100 text-amber-800",
    prompt: "Bhai 300 ke andar spicy veg biryani order karna, bina peanuts ke.",
  },
  {
    tag: "Hindi (हिन्दी)",
    badgeClass: "bg-pink-100 text-pink-800",
    prompt: "मुझे कुछ मीठा, गुलाब जामुन या आइसक्रीम दिखाओ",
  },
  {
    tag: "French (Français)",
    badgeClass: "bg-emerald-100 text-emerald-800",
    prompt: "Je veux un dessert français sans arachides sous ₹300",
  },
];

const CITIES = [
  { name: "Bengaluru", pill: "bg-orange-50 text-orange-800 border-orange-200" },
  { name: "Mumbai", pill: "bg-rose-50 text-rose-800 border-rose-200" },
  { name: "Delhi", pill: "bg-amber-50 text-amber-800 border-amber-200" },
  { name: "Hyderabad", pill: "bg-violet-50 text-violet-800 border-violet-200" },
  { name: "Chennai", pill: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  { name: "Pune", pill: "bg-sky-50 text-sky-800 border-sky-200" },
];

const QUICK_GUIDE_STEPS = [
  {
    step: "01",
    badge: "from-orange-500 to-rose-500",
    card: "border-orange-200/70 bg-gradient-to-br from-orange-50/80 via-white to-rose-50/60",
    title: "Zero-Login Instant Session",
    desc: "Open Genie AI or Explore immediately—an isolated user profile & MCP Bearer token is created automatically. Customize diet (Veg, Non-Veg, Jain, Eggetarian), allergens, city, and budget anytime in Profile.",
    link: "/profile",
    cta: "Open Profile",
  },
  {
    step: "02",
    badge: "from-rose-500 to-pink-500",
    card: "border-rose-200/70 bg-gradient-to-br from-rose-50/80 via-white to-pink-50/60",
    title: "Ask Genie in Any Language",
    desc: "Type or speak (Voice mic) in English, Hinglish, Hindi, Kannada, Tamil, Telugu, or French. Watch every live MCP tool call (search_restaurants, get_menu, add_to_cart) execute transparently.",
    link: "/genie",
    cta: "Open Genie AI",
  },
  {
    step: "03",
    badge: "from-violet-500 to-indigo-500",
    card: "border-violet-200/70 bg-gradient-to-br from-violet-50/80 via-white to-sky-50/60",
    title: "Browse All Categories & Cities",
    desc: "Use Restaurant Explorer to filter by Chinese, French, Italian, Sweets, Ice Cream, Desserts, Street Food, Healthy, Biryani, Jain, price, rating, and simulated ETA.",
    link: "/explore",
    cta: "Open Explore",
  },
  {
    step: "04",
    badge: "from-emerald-500 to-teal-500",
    card: "border-emerald-200/70 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/60",
    title: "Preview, Confirm & Live Track",
    desc: "Every order generates a cryptographic confirmation_id bound to your cart version (plus extra confirmation above ₹2,000), then streams live from PLACED to DELIVERED via SSE.",
    link: "/orders",
    cta: "View Orders",
  },
];

const FEATURE_MATRIX = [
  {
    icon: ShieldCheck,
    iconBg: "bg-emerald-100 text-emerald-700",
    cardBg: "hover:border-emerald-200",
    title: "Deterministic Diet & Allergen Guards",
    desc: "Veg, Jain (no onion/garlic/root veg), Eggetarian, and normalized allergen aliases (peanut/groundnut, milk/dairy/paneer) enforced in backend code.",
  },
  {
    icon: Lock,
    iconBg: "bg-rose-100 text-rose-700",
    cardBg: "hover:border-rose-200",
    title: "Prompt-Injection & Replay Defense",
    desc: "Malicious restaurant text is sanitized; orders cannot bypass preview_order or replay consumed confirmation_id tokens.",
  },
  {
    icon: Server,
    iconBg: "bg-violet-100 text-violet-700",
    cardBg: "hover:border-violet-200",
    title: "Authenticated Streamable HTTP MCP",
    desc: "External AI assistants connect to /mcp with Bearer tokens from POST /api/eval/token and invoke the exact 8 tools.",
  },
  {
    icon: Globe2,
    iconBg: "bg-sky-100 text-sky-700",
    cardBg: "hover:border-sky-200",
    title: "Multilingual & Hinglish Ordering",
    desc: "Understands English, Hinglish, Hindi, regional Indian languages, and French while translating searches cleanly to catalogue items.",
  },
  {
    icon: Mic,
    iconBg: "bg-pink-100 text-pink-700",
    cardBg: "hover:border-pink-200",
    title: "Voice Input & Spoken Replies",
    desc: "Browser SpeechRecognition across EN-IN, HI-IN, KN-IN, TA-IN, TE-IN, and FR-FR with optional text-to-speech playback.",
  },
  {
    icon: Clock,
    iconBg: "bg-amber-100 text-amber-700",
    cardBg: "hover:border-amber-200",
    title: "Durable Order Simulator & SSE",
    desc: "Orders persist transitions (PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED) and support valid cancellations.",
  },
  {
    icon: ShoppingBag,
    iconBg: "bg-orange-100 text-orange-700",
    cardBg: "hover:border-orange-200",
    title: "Multi-Turn Cart & Usuals Memory",
    desc: "Conversational edits ('Make it two', 'Order my usual') backed by versioned PostgreSQL carts and OrderHistory.",
  },
  {
    icon: UtensilsCrossed,
    iconBg: "bg-teal-100 text-teal-700",
    cardBg: "hover:border-teal-200",
    title: "Every Food Category Covered",
    desc: "Indian, Chinese, French, Italian, Mexican, Street Food, Healthy Bowls, Sweets/Mithai, Ice Cream, Cakes & Beverages.",
  },
];

export function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pb-14 pt-12 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-gradient-to-r from-orange-100/90 via-rose-100/80 to-amber-100/80 px-4 py-1.5 text-xs font-bold text-rose-800 shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-orange-600" />
              AccioJob India AI Open 2026 • Streamable HTTP MCP Commerce
            </div>
            <h1 className="font-display mt-5 text-4xl font-extrabold tracking-tight text-stone-900 sm:text-5xl lg:text-6xl">
              Order food with AI that{" "}
              <span className="bg-gradient-to-r from-orange-600 via-rose-500 to-amber-500 bg-clip-text text-transparent">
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
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 via-rose-500 to-amber-500 px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-orange-500/25 transition hover:-translate-y-0.5 hover:brightness-105"
              >
                Order food with AI
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-2xl border border-orange-200 bg-white/90 px-6 py-3.5 text-base font-semibold text-stone-800 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-orange-300 hover:bg-orange-50/70"
              >
                Explore All Categories
              </Link>
              <Link
                to="/developer"
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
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
            <div className="rounded-3xl border border-orange-200/70 bg-white/85 p-6 shadow-xl shadow-orange-500/10 backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-orange-100 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                  Click Any Prompt to Try Now
                </span>
                <span className="rounded-full bg-gradient-to-r from-emerald-100 to-teal-100 px-3 py-0.5 text-[11px] font-bold text-emerald-800">
                  Any Language
                </span>
              </div>
              <div className="mt-4 space-y-2.5">
                {EXAMPLE_PROMPTS.map((item, idx) => (
                  <Link
                    key={idx}
                    to={`/genie?prompt=${encodeURIComponent(item.prompt)}`}
                    className="block rounded-2xl border border-stone-100 bg-gradient-to-r from-white to-orange-50/40 p-3 transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-sm"
                  >
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${item.badgeClass}`}
                    >
                      {item.tag}
                    </span>
                    <span className="mt-1.5 block text-sm font-medium text-stone-800">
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
      <section className="border-y border-orange-100/80 bg-white/75 py-14 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600">
            <BookOpen className="h-4 w-4" />
            Quick Guide — How to Use Twiggy Genie
          </div>
          <h2 className="font-display mt-2 text-2xl font-bold text-stone-900 sm:text-3xl">
            From prompt to confirmed delivery in 4 steps
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {QUICK_GUIDE_STEPS.map((s) => (
              <motion.div
                key={s.step}
                whileHover={{ y: -3 }}
                className={`flex flex-col justify-between rounded-3xl border p-5 shadow-sm transition ${s.card}`}
              >
                <div>
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br ${s.badge} font-mono text-xs font-bold text-white shadow-sm`}
                  >
                    {s.step}
                  </span>
                  <h3 className="mt-3.5 font-display text-base font-bold text-stone-900">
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
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* All Features Overview */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-600">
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
              <motion.div
                key={feat.title}
                whileHover={{ y: -3 }}
                className={`rounded-3xl border border-stone-200/80 bg-white/85 p-5 shadow-sm backdrop-blur transition ${feat.cardBg}`}
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl ${feat.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 font-display text-sm font-bold text-stone-900">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  {feat.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Supported Cities + Architecture Note */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-orange-200/70 bg-white/85 p-6 shadow-sm backdrop-blur">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-800">
            <MapPin className="h-4 w-4 text-rose-500" />
            Supported Cities &amp; Multi-Cuisine Coverage
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {CITIES.map((city) => (
              <span
                key={city.name}
                className={`rounded-full border px-3.5 py-1 text-xs font-bold ${city.pill}`}
              >
                {city.name}
              </span>
            ))}
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              8 MCP Tools Live
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
