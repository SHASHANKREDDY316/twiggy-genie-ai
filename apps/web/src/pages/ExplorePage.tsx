import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search, Star, Clock, ShieldAlert, Plus, X, Sparkles } from "lucide-react";
import { DIET_TYPES, type DietType } from "@twiggy/shared";
import { apiFetch } from "../services/api";
import { useAuthStore } from "../stores/useAuthStore";

const CATEGORY_PILLS = [
  { label: "All Categories", value: "", idle: "border-stone-200 bg-white text-stone-700" },
  { label: "Spicy", value: "Spicy", idle: "border-rose-200 bg-rose-50/80 text-rose-800" },
  { label: "Chinese", value: "Chinese", idle: "border-orange-200 bg-orange-50/80 text-orange-800" },
  { label: "French", value: "French", idle: "border-violet-200 bg-violet-50/80 text-violet-800" },
  { label: "Italian & Pizza", value: "Italian", idle: "border-red-200 bg-red-50/80 text-red-800" },
  { label: "Burgers & Mexican", value: "Burgers", idle: "border-amber-200 bg-amber-50/80 text-amber-800" },
  { label: "Healthy & Salads", value: "Healthy", idle: "border-emerald-200 bg-emerald-50/80 text-emerald-800" },
  { label: "Street Food", value: "Street Food", idle: "border-yellow-200 bg-yellow-50/80 text-yellow-800" },
  { label: "Sweets & Mithai", value: "Sweets", idle: "border-fuchsia-200 bg-fuchsia-50/80 text-fuchsia-800" },
  { label: "Ice Cream", value: "Ice Cream", idle: "border-pink-200 bg-pink-50/80 text-pink-800" },
  { label: "Desserts & Bakery", value: "Desserts", idle: "border-purple-200 bg-purple-50/80 text-purple-800" },
  { label: "Beverages & Chai", value: "Beverages", idle: "border-sky-200 bg-sky-50/80 text-sky-800" },
  { label: "Biryani", value: "Biryani", idle: "border-orange-200 bg-amber-50/80 text-orange-900" },
  { label: "South Indian", value: "South Indian", idle: "border-teal-200 bg-teal-50/80 text-teal-800" },
  { label: "North Indian", value: "North Indian", idle: "border-rose-200 bg-orange-50/80 text-rose-900" },
  { label: "Jain", value: "Jain", idle: "border-lime-200 bg-lime-50/80 text-lime-800" },
];

const CARD_ACCENTS = [
  "from-orange-400 via-rose-400 to-amber-400",
  "from-violet-400 via-fuchsia-400 to-pink-400",
  "from-emerald-400 via-teal-400 to-sky-400",
  "from-amber-400 via-orange-400 to-red-400",
];

export function ExplorePage() {
  const { user, loading: authLoading, fetchMe } = useAuthStore();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [cuisine, setCuisine] = useState("");
  const [diet, setDiet] = useState<DietType | "">("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [maxEta, setMaxEta] = useState("");
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(
    null,
  );
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);

  const params = new URLSearchParams();
  params.set("limit", "50");
  if (cityFilter) params.set("city", cityFilter);
  if (searchQuery) params.set("search_query", searchQuery);
  if (cuisine) params.set("cuisine", cuisine);
  if (diet) params.set("diet", diet);
  if (maxPrice) params.set("max_price", maxPrice);
  if (minRating) params.set("min_rating", minRating);
  if (maxEta) params.set("max_eta_minutes", maxEta);

  const { data, isLoading } = useQuery<{
    restaurants: Array<Record<string, unknown>>;
    etaDisclaimer: string;
  }>({
    queryKey: ["restaurants", params.toString()],
    queryFn: () => apiFetch(`/api/restaurants?${params.toString()}`),
    enabled: Boolean(user),
  });

  const { data: menuData } = useQuery<{
    restaurant: Record<string, unknown>;
    dishes: Array<Record<string, unknown>>;
  }>({
    queryKey: ["menu", selectedRestaurantId],
    queryFn: () => apiFetch(`/api/restaurants/${selectedRestaurantId}/menu`),
    enabled: Boolean(user && selectedRestaurantId),
  });

  const addDish = async (restaurantId: string, dishId: string) => {
    setCartFeedback(null);
    try {
      await apiFetch("/api/cart/items", {
        method: "POST",
        body: JSON.stringify({
          restaurant_id: restaurantId,
          dish_id: dishId,
          quantity: 1,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
      setCartFeedback("Added to cart! View & checkout on Genie AI.");
    } catch (err) {
      setCartFeedback(err instanceof Error ? err.message : "Could not add item.");
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-sm text-stone-500">
        Starting session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-stone-600">Could not reach the backend API.</p>
        <button
          type="button"
          onClick={() => void fetchMe()}
          className="mt-4 inline-block rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-orange-100 bg-gradient-to-r from-orange-50/90 via-rose-50/80 to-amber-50/90 p-6 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
              <Sparkles className="h-3.5 w-3.5" />
              Allergy &amp; Diet Verified Catalogue
            </div>
            <h1 className="font-display mt-1 text-2xl font-extrabold text-stone-900 sm:text-3xl">
              Restaurant Explorer
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Showing verified dishes compatible with your{" "}
              <span className="font-bold capitalize text-orange-700">
                {user.profile.diet}
              </span>{" "}
              profile ({cityFilter === "all" ? "All 6 Cities" : cityFilter}).
            </p>
          </div>
          {data?.etaDisclaimer && (
            <p className="max-w-md text-xs text-stone-500">{data.etaDisclaimer}</p>
          )}
        </div>
      </div>

      {/* Category Quick Pills */}
      <div className="mt-5 flex flex-wrap gap-2">
        {CATEGORY_PILLS.map((cat) => (
          <button
            key={cat.label}
            type="button"
            onClick={() => setCuisine(cat.value)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              cuisine === cat.value
                ? "border-transparent bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm shadow-orange-500/20"
                : `${cat.idle} hover:brightness-95`
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="mt-4 grid gap-3 rounded-3xl border border-orange-100 bg-white/85 p-4 shadow-sm backdrop-blur sm:grid-cols-3 lg:grid-cols-7">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-orange-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dish or restaurant..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50/60 py-2 pl-9 pr-3 text-sm outline-none focus:border-orange-400 focus:bg-white"
          />
        </div>
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          aria-label="City filter"
          className="rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2 text-sm font-medium"
        >
          <option value="all">All 6 Cities</option>
          <option value={user.profile.city}>My City ({user.profile.city})</option>
          <option value="Bengaluru">Bengaluru</option>
          <option value="Mumbai">Mumbai</option>
          <option value="Delhi">Delhi</option>
          <option value="Hyderabad">Hyderabad</option>
          <option value="Chennai">Chennai</option>
          <option value="Pune">Pune</option>
        </select>
        <input
          type="text"
          value={cuisine}
          onChange={(e) => setCuisine(e.target.value)}
          placeholder="Cuisine (e.g. French)"
          className="rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2 text-sm outline-none focus:border-orange-400 focus:bg-white"
        />
        <select
          value={diet}
          onChange={(e) => setDiet(e.target.value as DietType | "")}
          className="rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2 text-sm font-medium"
        >
          <option value="">Profile Diet ({user.profile.diet})</option>
          {DIET_TYPES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <input
          type="number"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="Max ₹ price"
          className="rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2 text-sm outline-none focus:border-orange-400 focus:bg-white"
        />
        <div className="flex gap-2">
          <input
            type="number"
            step="0.1"
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            placeholder="Min ★"
            className="w-1/2 rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2 text-sm"
          />
          <input
            type="number"
            value={maxEta}
            onChange={(e) => setMaxEta(e.target.value)}
            placeholder="Max min"
            className="w-1/2 rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2 text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-stone-500">
          Loading eligible restaurants...
        </div>
      ) : (data?.restaurants ?? []).length === 0 ? (
        <div className="mt-8 rounded-3xl border border-orange-100 bg-white/85 p-10 text-center shadow-sm">
          <p className="font-display text-base font-bold text-stone-800">
            No matching restaurants found
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Try clearing filters, switching city/diet, or verify on{" "}
            <Link to="/developer" className="font-semibold text-orange-600 underline">
              MCP / Dev
            </Link>{" "}
            that catalogue restaurants are seeded.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {(data?.restaurants ?? []).map((rest, idx) => (
            <div
              key={String(rest.id)}
              className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-stone-200/80 bg-white/90 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md"
            >
              <div
                className={`h-2 w-full bg-gradient-to-r ${CARD_ACCENTS[idx % CARD_ACCENTS.length]}`}
              />
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-stone-900">
                        {String(rest.name)}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-rose-600">
                        {String(rest.cuisine)}
                      </p>
                      <p className="text-[11px] font-medium text-stone-400">
                        {String(rest.city)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {String(rest.rating)}
                    </span>
                  </div>
                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-stone-600">
                    {String(rest.description)}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-700">
                      <Clock className="h-3 w-3" /> ~
                      {String(rest.estimatedEtaMinutes)} min
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                      {String(rest.matchingDishCount)} safe dishes
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartFeedback(null);
                    setSelectedRestaurantId(String(rest.id));
                  }}
                  className="mt-4 w-full rounded-2xl bg-gradient-to-r from-stone-900 to-stone-800 py-2.5 text-xs font-bold text-white transition group-hover:from-orange-500 group-hover:to-rose-500"
                >
                  Browse Menu
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Menu Modal */}
      {selectedRestaurantId && menuData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-orange-100 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-orange-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-stone-900">
                  {String(menuData.restaurant.name)}
                </h2>
                <p className="text-xs font-medium text-rose-600">
                  {String(menuData.restaurant.cuisine)} • Base ETA ~
                  {String(menuData.restaurant.estimatedBaseEtaMinutes)} min
                </p>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setSelectedRestaurantId(null)}
                className="rounded-xl bg-stone-100 p-1.5 text-stone-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cartFeedback && (
              <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                {cartFeedback}
              </div>
            )}

            <div className="mt-4 space-y-3">
              {menuData.dishes.map((dish) => {
                const eligible = Boolean(dish.isEligibleForUser);
                const reasons = Array.isArray(dish.ineligibilityReasons)
                  ? (dish.ineligibilityReasons as string[])
                  : [];
                return (
                  <div
                    key={String(dish.id)}
                    className={`flex items-center justify-between gap-4 rounded-2xl border p-4 transition ${
                      eligible
                        ? "border-stone-200 bg-gradient-to-r from-white to-orange-50/30 hover:border-orange-200"
                        : "border-stone-100 bg-stone-50 opacity-70"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-stone-900">
                          {String(dish.name)}
                        </span>
                        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase text-violet-700">
                          {String(dish.category ?? "Dish")}
                        </span>
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                          {String(dish.spiceLevel)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone-500">
                        {String(dish.description)}
                      </p>
                      <div className="mt-1.5 text-xs font-extrabold text-orange-700">
                        ₹{String(dish.priceRupees)} • ~
                        {String(dish.estimatedEtaMinutes)} min
                      </div>
                      {!eligible && reasons.length > 0 && (
                        <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-red-600">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                          {reasons[0]}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!eligible}
                      onClick={() =>
                        addDish(String(menuData.restaurant.id), String(dish.id))
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:from-stone-300 disabled:to-stone-300"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
