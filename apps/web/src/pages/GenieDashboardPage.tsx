import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Send,
  Sparkles,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Wrench,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Star,
  Plus,
} from "lucide-react";
import { apiFetch, apiUrl, streamGenieChat } from "../services/api";
import { useAuthStore } from "../stores/useAuthStore";
import { CartPanel, type CartData } from "../components/CartPanel";

interface ToolTraceEntry {
  toolName: string;
  label?: string;
  inputSummary: Record<string, unknown>;
  status: "running" | "success" | "error";
  durationMs?: number;
  resultSummary?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolTrace?: ToolTraceEntry[];
  restaurants?: Array<Record<string, unknown>>;
}

const QUICK_PROMPTS = [
  "Find spicy veg food under ₹300 without peanuts",
  "Show Chinese noodles or French desserts",
  "Show sweets and ice cream options",
  "कुछ मीठा या आइसक्रीम दिखाओ",
  "Je veux un dessert français sans arachides",
  "Bhai 300 ke andar spicy veg biryani order karna",
  "Yes, place the order",
];

const VOICE_LANGUAGES = [
  { code: "en-IN", label: "EN-IN" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "kn-IN", label: "ಕನ್ನಡ" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "te-IN", label: "తెలుగు" },
  { code: "fr-FR", label: "FR" },
];

export function GenieDashboardPage() {
  const { user, loading: authLoading, error: authError, fetchMe } = useAuthStore();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [sessionId, setSessionId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const initial = searchParams.get("prompt");
    if (initial && !input) {
      setInput(initial);
    }
  }, [searchParams]);

  const { data: cart, refetch: refetchCart } = useQuery<CartData>({
    queryKey: ["cart"],
    queryFn: () => apiFetch<CartData>("/api/cart"),
    enabled: Boolean(user),
  });

  const { data: trackedOrder, refetch: refetchOrder } = useQuery<
    Record<string, unknown>
  >({
    queryKey: ["order", activeOrderId],
    queryFn: () => apiFetch(`/api/orders/${activeOrderId}`),
    enabled: Boolean(user && activeOrderId),
  });

  // Live SSE tracking for recently placed order (G3)
  useEffect(() => {
    if (!activeOrderId) return;
    const tok = localStorage.getItem("tg_eval_bearer");
    const streamUrl = apiUrl(
      tok
        ? `/api/orders/${activeOrderId}/stream?token=${encodeURIComponent(tok)}`
        : `/api/orders/${activeOrderId}/stream`,
    );
    const es = new EventSource(streamUrl, {
      withCredentials: true,
    });
    es.addEventListener("status", () => {
      void refetchOrder();
    });
    es.onerror = () => {
      es.close();
    };
    return () => es.close();
  }, [activeOrderId, refetchOrder]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const sendMessage = async (textToSend?: string) => {
    const prompt = (textToSend ?? input).trim();
    if (!prompt || streaming) return;
    if (!textToSend) setInput("");

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: prompt,
    };
    const assistantId = `a_${Date.now()}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      toolTrace: [],
      restaurants: [],
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setStreaming(true);

    try {
      await streamGenieChat(
        { message: prompt, sessionId },
        {
          onSession: (sid) => setSessionId(sid),
          onToolStart: (info) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      toolTrace: [
                        ...(m.toolTrace ?? []),
                        {
                          toolName: info.toolName,
                          label: info.label,
                          inputSummary: info.inputSummary,
                          status: "running",
                        },
                      ],
                    }
                  : m,
              ),
            );
          },
          onToolResult: (trace) => {
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== assistantId) return m;
                const list = [...(m.toolTrace ?? [])];
                const idx = [...list]
                  .reverse()
                  .findIndex(
                    (t) =>
                      t.toolName === trace.toolName && t.status === "running",
                  );
                const realIdx = idx >= 0 ? list.length - 1 - idx : -1;
                if (realIdx >= 0) {
                  list[realIdx] = {
                    ...list[realIdx],
                    status: trace.status,
                    durationMs: trace.durationMs,
                    resultSummary: trace.resultSummary,
                  };
                } else {
                  list.push(trace);
                }
                return { ...m, toolTrace: list };
              }),
            );
          },
          onTextDelta: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + delta }
                  : m,
              ),
            );
          },
          onDone: (result) => {
            const reply = String(result.reply ?? "");
            const restaurants = Array.isArray(result.restaurants)
              ? (result.restaurants as Array<Record<string, unknown>>)
              : [];
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: reply || m.content,
                      restaurants,
                    }
                  : m,
              ),
            );
            if (result.order && typeof (result.order as any).orderId === "string") {
              setActiveOrderId(String((result.order as any).orderId));
            }
            void queryClient.invalidateQueries({ queryKey: ["cart"] });
            void refetchCart();

            if (ttsEnabled && "speechSynthesis" in window && reply) {
              window.speechSynthesis.cancel();
              window.speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
            }
          },
          onError: (msg) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: `Error: ${msg}` }
                  : m,
              ),
            );
          },
        },
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reach Genie.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: `Error: ${msg}` } : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice(
        "Voice recognition is not supported in this browser. Type your request below instead.",
      );
      return;
    }
    setVoiceNotice(null);
    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      setVoiceNotice("Could not capture audio. Please type your request.");
    };
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
      }
    };
    rec.start();
  };

  const quickAddDish = async (restaurantId: string, dishId: string) => {
    await apiFetch("/api/cart/items", {
      method: "POST",
      body: JSON.stringify({
        restaurant_id: restaurantId,
        dish_id: dishId,
        quantity: 1,
      }),
    });
    void refetchCart();
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-stone-500">
        Starting Twiggy Genie session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <Sparkles className="mx-auto h-10 w-10 text-orange-600" />
          <h2 className="font-display mt-4 text-xl font-bold text-stone-900">
            Backend connection unavailable
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            {authError || "Could not connect to the Twiggy Genie API server."}
          </p>
          <button
            type="button"
            onClick={() => void fetchMe()}
            className="mt-6 inline-block rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white hover:bg-orange-700"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chat + MCP Tool Trace Column */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-orange-100 bg-white/90 shadow-lg shadow-orange-500/5 backdrop-blur-md lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-orange-100 bg-gradient-to-r from-orange-50/90 via-rose-50/70 to-amber-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h1 className="font-display text-base font-bold text-stone-900">
                  Twiggy Genie Assistant
                </h1>
                <p className="text-xs text-stone-600">
                  Enforcing{" "}
                  <span className="font-bold capitalize text-emerald-700">
                    {user.profile.diet}
                  </span>
                  {user.profile.allergens.length > 0 &&
                    ` • No ${user.profile.allergens.join(", ")}`}{" "}
                  • Budget ₹{user.profile.defaultBudgetRupees}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTtsEnabled((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                ttsEnabled
                  ? "border-orange-300 bg-orange-100 text-orange-800"
                  : "border-orange-200/70 bg-white/80 text-stone-600 hover:bg-white"
              }`}
              title="Toggle voice replies"
            >
              {ttsEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-orange-600" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              Voice Reply
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5" style={{ maxHeight: "62vh", minHeight: "420px" }}>
            {messages.length === 0 && (
              <div className="rounded-3xl border border-dashed border-orange-200 bg-gradient-to-br from-orange-50/40 via-rose-50/30 to-violet-50/30 px-4 py-10 text-center">
                <p className="font-display text-xl font-extrabold text-stone-900">
                  What are you craving in {user.profile.city}?
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Ask in English, Hinglish, Hindi, French, or any language. All tool calls
                  execute live via MCP.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="rounded-full border border-orange-200/90 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-orange-800 shadow-2xs transition hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                {m.toolTrace && m.toolTrace.length > 0 && (
                  <div className="mb-2 w-full max-w-xl space-y-1.5 rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/70 via-white to-sky-50/50 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700">
                      <Wrench className="h-3 w-3 text-violet-600" />
                      MCP Tool Execution Trace
                    </div>
                    {m.toolTrace.map((t, i) => (
                      <div
                        key={i}
                        className="flex items-start justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs"
                      >
                        <div className="flex items-start gap-2">
                          {t.status === "running" && (
                            <Loader2 className="mt-0.5 h-3.5 w-3.5 animate-spin text-orange-600" />
                          )}
                          {t.status === "success" && (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600" />
                          )}
                          {t.status === "error" && (
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-red-600" />
                          )}
                          <div>
                            <div className="font-semibold text-stone-800">
                              {t.toolName}
                              {t.label ? (
                                <span className="ml-1.5 font-normal text-stone-500">
                                  — {t.label}
                                </span>
                              ) : null}
                            </div>
                            {t.resultSummary && (
                              <div className="mt-0.5 text-stone-600">
                                {t.resultSummary}
                              </div>
                            )}
                          </div>
                        </div>
                        {t.durationMs !== undefined && (
                          <span className="shrink-0 font-mono text-[11px] text-stone-400">
                            {t.durationMs}ms
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div
                  className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-2xs ${
                    m.role === "user"
                      ? "bg-gradient-to-r from-orange-500 to-rose-500 font-medium text-white shadow-orange-500/20"
                      : "border border-orange-100 bg-gradient-to-br from-white to-orange-50/35 text-stone-800"
                  }`}
                >
                  {m.content || (streaming ? "Thinking..." : "")}
                </div>

                {m.restaurants && m.restaurants.length > 0 && (
                  <div className="mt-3 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                    {m.restaurants.slice(0, 4).map((rest) => {
                      const dishes = Array.isArray(rest.matchingDishes)
                        ? (rest.matchingDishes as Array<Record<string, unknown>>)
                        : [];
                      return (
                        <div
                          key={String(rest.id)}
                          className="rounded-2xl border border-orange-100 bg-gradient-to-br from-white to-orange-50/40 p-3.5 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-display text-sm font-bold text-stone-900">
                                {String(rest.name)}
                              </h4>
                              <p className="text-xs text-stone-500">
                                {String(rest.cuisine)}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200/60 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                              {String(rest.rating)}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1 text-xs text-stone-500">
                            <Clock className="h-3 w-3" /> ~
                            {String(rest.estimatedEtaMinutes)} min (simulated)
                          </div>
                          <div className="mt-2.5 space-y-1.5">
                            {dishes.slice(0, 2).map((d) => (
                              <div
                                key={String(d.id)}
                                className="flex items-center justify-between gap-2 rounded-xl border border-orange-100/70 bg-white/90 px-2.5 py-1.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-medium text-stone-800">
                                    {String(d.name)}
                                  </div>
                                  <div className="text-stone-500">
                                    ₹{String(d.priceRupees)} •{" "}
                                    {String(d.spiceLevel)}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    quickAddDish(String(rest.id), String(d.id))
                                  }
                                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs hover:brightness-105"
                                >
                                  <Plus className="h-3 w-3" />
                                  Add
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-orange-100 bg-gradient-to-r from-orange-50/50 via-white to-rose-50/40 p-4">
            {voiceNotice && (
              <p className="mb-2 text-xs text-amber-700">{voiceNotice}</p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value)}
                aria-label="Voice input language"
                className="h-11 rounded-xl border border-orange-200/80 bg-white/90 px-2 text-xs font-medium text-stone-700 outline-none focus:border-orange-400"
              >
                {VOICE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
                  listening
                    ? "border-rose-300 bg-rose-50 text-rose-600"
                    : "border-orange-200/80 bg-white/90 text-stone-600 hover:bg-orange-50"
                }`}
                title="Voice input"
                aria-label="Voice input"
              >
                {listening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Genie in any language... e.g., 'Chinese noodles', 'French dessert', 'सweets', 'कुछ तीखा'"
                className="h-11 flex-1 rounded-xl border border-orange-200/80 bg-white px-4 text-sm outline-none focus:border-orange-400"
              />
              <button
                type="submit"
                disabled={streaming || !input.trim()}
                className="flex h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:brightness-105 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                Send
              </button>
            </form>
          </div>
        </div>

        {/* Live Cart + Active Order Column */}
        <div className="space-y-6 lg:col-span-4">
          <CartPanel
            cart={cart ?? null}
            onCartChanged={() => void refetchCart()}
            onOrderPlaced={(orderId) => setActiveOrderId(orderId)}
          />

          {trackedOrder && (
            <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-teal-50/80 p-5 shadow-sm backdrop-blur-md">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-stone-900">
                  Live Order Tracker
                </h3>
                <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  {String(trackedOrder.status)}
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-600">
                Order {String(trackedOrder.orderId)} • ETA{" "}
                {String(trackedOrder.estimatedMinutes)} min
              </p>
              <Link
                to={`/orders/${String(trackedOrder.orderId)}`}
                className="mt-3 inline-block text-xs font-semibold text-orange-600 hover:underline"
              >
                Open full timeline →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
