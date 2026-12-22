import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { DIET_LABELS, DIET_TYPES, type DietType } from "@twiggy/shared";
import { apiFetch } from "../services/api";
import { useAuthStore } from "../stores/useAuthStore";
import { RotateCcw, Save } from "lucide-react";

export function ProfilePage() {
  const { user, loading: authLoading, fetchMe, resetSession } = useAuthStore();
  const navigate = useNavigate();

  const [diet, setDiet] = useState<DietType>("veg");
  const [allergensText, setAllergensText] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [address, setAddress] = useState("");
  const [budgetRupees, setBudgetRupees] = useState(500);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user?.profile) {
      setDiet(user.profile.diet);
      setAllergensText(user.profile.allergens.join(", "));
      setCity(user.profile.city);
      setAddress(user.profile.address);
      setBudgetRupees(user.profile.defaultBudgetRupees);
    }
  }, [user]);

  const { data: historyData } = useQuery<{
    history: Array<Record<string, unknown>>;
  }>({
    queryKey: ["order-history"],
    queryFn: () => apiFetch("/api/preferences/history"),
    enabled: Boolean(user),
  });

  if (authLoading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-sm text-stone-500">
        Loading profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-stone-600">Could not load profile session.</p>
        <button
          type="button"
          onClick={() => void fetchMe()}
          className="mt-4 inline-block rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const allergens = allergensText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    await apiFetch("/api/profile", {
      method: "PUT",
      body: JSON.stringify({
        diet,
        allergens,
        city,
        address,
        budgetRupees,
      }),
    });
    await fetchMe();
    setSavedMsg("Profile updated and enforced across Genie & MCP.");
  };

  const reorderUsual = async (restaurantId: string, dishId: string) => {
    await apiFetch("/api/cart/items", {
      method: "POST",
      body: JSON.stringify({
        restaurant_id: restaurantId,
        dish_id: dishId,
        quantity: 1,
        replace_different_restaurant: true,
      }),
    });
    navigate("/genie");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7"
        >
          <h1 className="font-display text-2xl font-bold text-stone-900">
            Dietary &amp; Delivery Profile
          </h1>
          <p className="text-xs text-stone-500">
            These rules are enforced deterministically in backend code for every
            API and MCP request.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Diet
              </label>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value as DietType)}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm"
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
                Default Budget (₹)
              </label>
              <input
                type="number"
                min={50}
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Allergens (comma-separated)
            </label>
            <input
              type="text"
              value={allergensText}
              onChange={(e) => setAllergensText(e.target.value)}
              placeholder="peanuts, dairy, shellfish"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Preferred City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Delivery Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          {savedMsg && (
            <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
              {savedMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void resetSession()}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Isolated Session
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
            >
              <Save className="h-4 w-4" />
              Save Preferences
            </button>
          </div>
        </form>

        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-stone-900">
            Your Usual Dishes (Preference Memory)
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Derived strictly from your verified past orders.
          </p>

          <div className="mt-4 space-y-3">
            {(historyData?.history ?? []).length === 0 ? (
              <p className="text-xs text-stone-400">
                No past orders yet. Place your first order to build your usuals.
              </p>
            ) : (
              historyData!.history.map((h) => (
                <div
                  key={String(h.dishId)}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-stone-100 bg-stone-50 p-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-stone-900">
                      {String(h.dishName)}
                    </div>
                    <div className="text-xs text-stone-500">
                      {String(h.restaurantName)} • ₹{String(h.priceRupees)} •{" "}
                      {String(h.frequency)}x ordered
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!h.currentlyOrderable}
                    onClick={() =>
                      reorderUsual(String(h.restaurantId), String(h.dishId))
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 disabled:bg-stone-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reorder
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
