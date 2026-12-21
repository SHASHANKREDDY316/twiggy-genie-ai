import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DIET_LABELS, DIET_TYPES, type DietType } from "@twiggy/shared";
import { apiFetch } from "../services/api";
import { useAuthStore, type AuthUser } from "../stores/useAuthStore";
import { Sparkles, KeyRound } from "lucide-react";

export function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState<DietType>("veg");
  const [allergensText, setAllergensText] = useState("peanuts");
  const [city, setCity] = useState("Bengaluru");
  const [budgetRupees, setBudgetRupees] = useState(500);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { setUser, fetchMe } = useAuthStore();
  const navigate = useNavigate();

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      localStorage.removeItem("tg_eval_bearer");
      if (mode === "login") {
        const res = await apiFetch<{ user: AuthUser }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        setUser(res.user);
      } else {
        const allergens = allergensText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const res = await apiFetch<{ user: AuthUser }>("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify({
            name,
            email,
            password,
            diet,
            allergens,
            city,
            budgetRupees,
          }),
        });
        setUser(res.user);
      }
      navigate("/genie");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const launchEvalSandboxDemo = async () => {
    setBusy(true);
    setError(null);
    try {
      const allergens = allergensText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const { token } = await apiFetch<{ token: string }>("/api/eval/token", {
        method: "POST",
        body: JSON.stringify({
          diet,
          allergens,
          city,
          budget: budgetRupees,
        }),
      });
      localStorage.setItem("tg_eval_bearer", token);
      await fetchMe();
      navigate("/genie");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo launch failed.");
    } finally {
      setBusy(false);
    }
  };

  const fillDemoCreds = () => {
    setMode("login");
    setEmail("demo@twiggygenie.dev");
    setPassword("DemoPass123!");
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold text-stone-900">
            {mode === "login" ? "Welcome back" : "Create your profile"}
          </h1>
          <div className="inline-flex rounded-xl bg-stone-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === "login" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`rounded-lg px-3 py-1.5 transition ${
                mode === "signup" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"
              }`}
            >
              Sign up
            </button>
          </div>
        </div>

        <form onSubmit={submitForm} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Shashank Reddy"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
          </div>

          {mode === "signup" && (
            <div className="grid gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Diet Preference
                </label>
                <select
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as DietType)}
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  {DIET_TYPES.map((d) => (
                    <option key={d} value={d}>
                      {DIET_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Allergens (comma-separated)
                </label>
                <input
                  type="text"
                  value={allergensText}
                  onChange={(e) => setAllergensText(e.target.value)}
                  placeholder="peanuts, dairy"
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Default Budget (₹)
                </label>
                <input
                  type="number"
                  min={50}
                  value={budgetRupees}
                  onChange={(e) => setBudgetRupees(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-orange-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-60"
          >
            {busy ? "Please wait..." : mode === "login" ? "Log in" : "Create Account"}
          </button>
        </form>

        <div className="mt-6 space-y-2.5 border-t border-stone-100 pt-5">
          <button
            type="button"
            onClick={launchEvalSandboxDemo}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 py-2.5 text-xs font-semibold text-orange-800 transition hover:bg-orange-100"
          >
            <Sparkles className="h-4 w-4" />
            Instant Isolated Sandbox Session (via /api/eval/token)
          </button>
          <button
            type="button"
            onClick={fillDemoCreds}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Fill Disposable Demo Account Credentials
          </button>
        </div>
      </div>
    </div>
  );
}
