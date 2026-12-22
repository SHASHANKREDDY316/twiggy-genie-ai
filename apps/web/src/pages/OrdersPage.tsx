import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ACTIVE_ORDER_PROGRESSION } from "@twiggy/shared";
import { apiFetch } from "../services/api";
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
    const streamUrl = tok
      ? `/api/orders/${String(activeOrder.orderId)}/stream?token=${encodeURIComponent(tok)}`
      : `/api/orders/${String(activeOrder.orderId)}/stream`;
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
          className="mt-4 inline-block rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white"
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-display text-2xl font-bold text-stone-900">
        Order Tracking
      </h1>

      {orders.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-10 text-center">
          <p className="text-sm text-stone-500">You have no orders yet.</p>
          <Link
            to="/genie"
            className="mt-4 inline-block rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Order with Genie
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            {orders.map((o) => {
              const isSelected = activeOrder?.orderId === o.orderId;
              return (
                <Link
                  key={String(o.orderId)}
                  to={`/orders/${String(o.orderId)}`}
                  className={`block rounded-2xl border p-4 transition ${
                    isSelected
                      ? "border-orange-400 bg-orange-50/60"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-stone-900">
                      {String((o.restaurant as any)?.name)}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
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
            <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800">
                    <Clock className="h-3.5 w-3.5" />
                    Simulated ETA: {String(activeOrder.estimatedMinutes)} min
                  </span>
                  {Boolean(activeOrder.cancellable) && (
                    <button
                      type="button"
                      onClick={() => cancelOrder(String(activeOrder.orderId))}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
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
                  <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">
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
                          className={`rounded-2xl border p-3 text-center text-xs font-semibold ${
                            reached
                              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                              : "border-stone-100 bg-stone-50 text-stone-400"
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
              <div className="mt-6 border-t border-stone-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Items
                </h3>
                <div className="mt-2 space-y-2">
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
                  <div className="flex justify-between border-t border-stone-100 pt-2 text-base font-bold text-stone-900">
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
