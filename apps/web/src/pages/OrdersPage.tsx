import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ACTIVE_ORDER_PROGRESSION } from "@twiggy/shared";
import { apiFetch, apiUrl } from "../services/api";
import { useAuthStore } from "../stores/useAuthStore";
import { CheckCircle2, Clock, XCircle } from "lucide-react";

export function OrdersPage() {
  const { user, loading: authLoading, fetchMe } = useAuthStore();
  const { id } = useParams();

  const { data, refetch } = useQuery<{
    orders: Array<Record<string, unknown>>;
  }>({
    queryKey: ["orders"],
    queryFn: () => apiFetch("/api/orders"),
    enabled: Boolean(user),
    refetchInterval: 8000,
  });

  const orders = data?.orders ?? [];
  const activeOrder = id
    ? orders.find((o) => o.orderId === id) ?? orders[0]
    : orders[0];

  useEffect(() => {
    if (!activeOrder?.orderId) return;
    const status = String(activeOrder.status);
    if (status === "DELIVERED" || status === "CANCELLED") return;

    const tok = localStorage.getItem("tg_eval_bearer");
    const streamUrl = apiUrl(
      tok
        ? `/api/orders/${String(activeOrder.orderId)}/stream?token=${encodeURIComponent(tok)}`
        : `/api/orders/${String(activeOrder.orderId)}/stream`,
    );
    const es = new EventSource(streamUrl, {
      withCredentials: true,
    });
    es.addEventListener("status", () => {
      void refetch();
    });
    es.onerror = () => es.close();
    return () => es.close();
  }, [activeOrder?.orderId, activeOrder?.status, refetch]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-sm text-stone-500">
        Loading orders...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-stone-600">Could not reach the orders API.</p>
        <button
          type="button"
          onClick={() => void fetchMe()}
          className="mt-4 inline-block rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange-500/20"
        >
          Retry
        </button>
      </div>
    );
  }

  const cancelOrder = async (orderId: string) => {
    await apiFetch(`/api/orders/${orderId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason: "User cancelled via tracking UI" }),
    });
    void refetch();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-orange-100 bg-gradient-to-r from-orange-50/90 via-rose-50/75 to-emerald-50/75 p-6 shadow-sm backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
          SSE Live Progression
        </span>
        <h1 className="font-display mt-2 text-2xl font-bold text-stone-900">
          Order Tracking
        </h1>
        <p className="mt-1 text-xs text-stone-600">
          Follow real-time durable status updates from PLACED through DELIVERED across refreshes.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-3xl border border-orange-100 bg-gradient-to-b from-white/95 to-orange-50/40 p-10 text-center shadow-sm backdrop-blur-md">
          <p className="text-sm text-stone-600">You have no orders yet.</p>
          <Link
            to="/genie"
            className="mt-4 inline-block rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:brightness-105"
          >
            Order with Genie
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            {orders.map((o) => {
              const isSelected = activeOrder?.orderId === o.orderId;
              return (
                <Link
                  key={String(o.orderId)}
                  to={`/orders/${String(o.orderId)}`}
                  className={`block rounded-2xl border p-4 shadow-2xs transition ${
                    isSelected
                      ? "border-orange-300 bg-gradient-to-r from-orange-50 to-rose-50/80 shadow-sm"
                      : "border-orange-100 bg-white/90 hover:border-orange-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-stone-900">
                      {String((o.restaurant as any)?.name)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        o.status === "CANCELLED"
                          ? "bg-rose-100 text-rose-800"
                          : o.status === "DELIVERED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {String(o.status)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-stone-500">
                    ₹{String(o.totalRupees)} • {String(o.orderId).slice(0, 12)}
                  </div>
                </Link>
              );
            })}
          </div>

          {activeOrder && (
            <div className="rounded-3xl border border-orange-100 bg-white/90 p-6 shadow-sm backdrop-blur-md lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-orange-100 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-stone-900">
                    {String((activeOrder.restaurant as any)?.name)}
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Order ID: {String(activeOrder.orderId)} • Deliver to{" "}
                    {String(activeOrder.deliveryAddress)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800">
                    <Clock className="h-3.5 w-3.5" />
                    Simulated ETA: {String(activeOrder.estimatedMinutes)} min
                  </span>
                  {Boolean(activeOrder.cancellable) && (
                    <button
                      type="button"
                      onClick={() => cancelOrder(String(activeOrder.orderId))}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>

              {/* Progression Stepper */}
              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Live Status Progression
                </h3>
                {activeOrder.status === "CANCELLED" ? (
                  <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
                    Order Cancelled
                  </div>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-5">
                    {ACTIVE_ORDER_PROGRESSION.map((step, idx) => {
                      const currentIdx = ACTIVE_ORDER_PROGRESSION.indexOf(
                        activeOrder.status as any,
                      );
                      const reached = idx <= currentIdx;
                      return (
                        <div
                          key={step}
                          className={`rounded-2xl border p-3 text-center text-xs font-semibold transition ${
                            reached
                              ? "border-emerald-200 bg-gradient-to-b from-emerald-50 to-teal-50/70 text-emerald-900 shadow-2xs"
                              : "border-orange-100/70 bg-stone-50/70 text-stone-400"
                          }`}
                        >
                          <CheckCircle2
                            className={`mx-auto mb-1.5 h-4 w-4 ${
                              reached ? "text-emerald-600" : "text-stone-300"
                            }`}
                          />
                          {step.replace(/_/g, " ")}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Items */}
              <div className="mt-6 border-t border-orange-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Items
                </h3>
                <div className="mt-2 space-y-2 rounded-2xl bg-orange-50/40 p-4">
                  {((activeOrder.items as Array<Record<string, unknown>>) ?? []).map(
                    (it, idx) => (
                      <div
                        key={idx}
                        className="flex justify-between text-sm text-stone-700"
                      >
                        <span>
                          {String(it.quantity)}x {String(it.name)}
                        </span>
                        <span className="font-semibold">
                          ₹{String(it.lineTotalRupees)}
                        </span>
                      </div>
                    ),
                  )}
                  <div className="flex justify-between border-t border-orange-200/70 pt-2 text-base font-bold text-stone-900">
                    <span>Total Paid</span>
                    <span>₹{String(activeOrder.totalRupees)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
