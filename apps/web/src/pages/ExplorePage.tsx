import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search, Star, Clock, ShieldAlert, Plus, X } from "lucide-react";
import { DIET_TYPES, type DietType } from "@twiggy/shared";
import { apiFetch } from "../services/api";
import { useAuthStore } from "../stores/useAuthStore";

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
      setCartFeedback("Added to cart!");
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
          className="mt-4 inline-block rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-900">
            Restaurant Explorer
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Showing verified dishes compatible with your{" "}
            <span className="font-semibold capitalize">{user.profile.diet}</span>{" "}
            profile ({cityFilter === "all" ? "All 6 Cities" : cityFilter}).
          </p>
        </div>
        {data?.etaDisclaimer && (
          <p className="text-xs text-stone-400">{data.etaDisclaimer}</p>
        )}
      </div>

      {/* Category Quick Pills */}
      <div className="mt-5 flex flex-wrap gap-2">
        {[
          { label: "All Categories", value: "" },
          { label: "Spicy", value: "Spicy" },
          { label: "Chinese", value: "Chinese" },
          { label: "French", value: "French" },
          { label: "Italian & Pizza", value: "Italian" },
          { label: "Burgers & Mexican", value: "Burgers" },
          { label: "Healthy & Salads", value: "Healthy" },
          { label: "Street Food", value: "Street Food" },
          { label: "Sweets & Mithai", value: "Sweets" },
          { label: "Ice Cream", value: "Ice Cream" },
          { label: "Desserts & Bakery", value: "Desserts" },
          { label: "Beverages & Chai", value: "Beverages" },
          { label: "Biryani", value: "Biryani" },
          { label: "South Indian", value: "South Indian" },
          { label: "North Indian", value: "North Indian" },
          { label: "Jain", value: "Jain" },
        ].map((cat) => (
          <button
            key={cat.label}
            type="button"
            onClick={() => setCuisine(cat.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              cuisine === cat.value
                ? "bg-orange-600 text-white shadow-xs"
                : "border border-stone-200 bg-white text-stone-700 hover:border-orange-300 hover:bg-orange-50/50"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="mt-3 grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-3 lg:grid-cols-7">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dish or restaurant..."
            className="w-full rounded-xl border border-stone-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-orange-500"
          />
        </div>
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          aria-label="City filter"
          className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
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
          placeholder="Cuisine (e.g. South Indian)"
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-orange-500"
        />
        <select
          value={diet}
          onChange={(e) => setDiet(e.target.value as DietType | "")}
          className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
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
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-orange-500"
        />
        <div className="flex gap-2">
          <input
            type="number"
            step="0.1"
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            placeholder="Min ★"
            className="w-1/2 rounded-xl border border-stone-300 px-2.5 py-2 text-sm"
          />
          <input
            type="number"
            value={maxEta}
            onChange={(e) => setMaxEta(e.target.value)}
            placeholder="Max min"
            className="w-1/2 rounded-xl border border-stone-300 px-2.5 py-2 text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-stone-500">
          Loading eligible restaurants...
        </div>
      ) : (data?.restaurants ?? []).length === 0 ? (
        <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-10 text-center">
          <p className="font-display text-base font-bold text-stone-800">
            No matching restaurants found
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Try clearing filters, switching your city/diet in Profile, or verify on{" "}
            <Link to="/developer" className="font-semibold text-orange-600 underline">
              MCP / Dev
            </Link>{" "}
            that catalogue restaurants are seeded.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {(data?.restaurants ?? []).map((rest) => (
            <div
              key={String(rest.id)}
              className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition hover:border-orange-200"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-stone-900">
                      {String(rest.name)}
                    </h3>
                    <p className="text-xs font-medium text-stone-500">
                      {String(rest.cuisine)} • {String(rest.city)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    {String(rest.rating)}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-stone-600">
                  {String(rest.description)}
                </p>
                <div className="mt-3 flex items-center gap-3 text-xs text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> ~
                    {String(rest.estimatedEtaMinutes)} min
                  </span>
                  <span>• {String(rest.matchingDishCount)} safe dishes</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCartFeedback(null);
                  setSelectedRestaurantId(String(rest.id));
                }}
                className="mt-4 w-full rounded-xl bg-stone-900 py-2.5 text-xs font-semibold text-white transition hover:bg-orange-600"
              >
                Browse Menu
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Menu Modal */}
      {selectedRestaurantId && menuData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-stone-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-stone-900">
                  {String(menuData.restaurant.name)}
                </h2>
                <p className="text-xs text-stone-500">
                  {String(menuData.restaurant.cuisine)} • Base ETA ~
                  {String(menuData.restaurant.estimatedBaseEtaMinutes)} min
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRestaurantId(null)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cartFeedback && (
              <div className="mt-3 rounded-xl bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-800">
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
                    className={`flex items-center justify-between gap-4 rounded-2xl border p-4 ${
                      eligible
                        ? "border-stone-200 bg-white"
                        : "border-stone-100 bg-stone-50 opacity-70"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-900">
                          {String(dish.name)}
                        </span>
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-stone-600">
                          {String(dish.spiceLevel)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {String(dish.description)}
                      </p>
                      <div className="mt-1 text-xs font-bold text-stone-800">
                        ₹{String(dish.priceRupees)} • ~
                        {String(dish.estimatedEtaMinutes)} min
                      </div>
                      {!eligible && reasons.length > 0 && (
                        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-red-600">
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
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:bg-stone-300"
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
