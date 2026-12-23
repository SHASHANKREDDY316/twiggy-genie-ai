import { useState } from "react";
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { apiFetch } from "../services/api";

export interface CartData {
  cartId: string | null;
  version: number;
  restaurant: { id: string; name: string; city: string; isOpen: boolean } | null;
  items: Array<{
    cartItemId: string;
    dishId: string;
    name: string;
    quantity: number;
    unitPriceRupees: number;
    lineTotalRupees: number;
    safetyValid: boolean;
  }>;
  subtotalRupees: number;
  deliveryFeeRupees: number;
  totalRupees: number;
  estimatedEtaMinutes: number | null;
  requiresHighValueConfirmation: boolean;
  warnings: string[];
  isOrderable: boolean;
}

export interface PreviewData {
  confirmation_id: string;
  expires_at: string;
  totalRupees: number;
  subtotalRupees: number;
  deliveryFeeRupees: number;
  estimatedEtaMinutes: number;
  deliveryAddress: string;
  requiresHighValueConfirmation: boolean;
  warnings: string[];
}

export function CartPanel({
  cart,
  onCartChanged,
  onOrderPlaced,
}: {
  cart: CartData | null;
  onCartChanged: () => void;
  onOrderPlaced: (orderId: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [highValueAck, setHighValueAck] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateQty = async (dishId: string, quantity: number) => {
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      await apiFetch(`/api/cart/items/${dishId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      });
      onCartChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update item.");
    } finally {
      setBusy(false);
    }
  };

  const clearCart = async () => {
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      await apiFetch("/api/cart", { method: "DELETE" });
      onCartChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear cart.");
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<PreviewData>("/api/orders/preview", {
        method: "POST",
        body: JSON.stringify({ high_value_confirmed: highValueAck }),
      });
      setPreview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed.");
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const order = await apiFetch<{ orderId: string }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          confirmation_id: preview.confirmation_id,
          high_value_confirmed: highValueAck,
        }),
      });
      setPreview(null);
      setHighValueAck(false);
      onCartChanged();
      onOrderPlaced(order.orderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order placement failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col rounded-3xl border border-orange-100 bg-white/90 p-5 shadow-lg shadow-orange-500/5 backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-orange-100/80 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-orange-100 to-rose-100 text-orange-600">
            <ShoppingBag className="h-4 w-4" />
          </span>
          <h3 className="font-display text-base font-bold text-stone-900">
            Live Cart
          </h3>
        </div>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            disabled={busy}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {!cart || cart.items.length === 0 ? (
        <div className="my-4 rounded-2xl border border-dashed border-orange-200 bg-gradient-to-br from-orange-50/50 via-rose-50/30 to-amber-50/40 px-4 py-10 text-center">
          <p className="text-sm font-semibold text-stone-600">Your cart is empty</p>
          <p className="mt-1 text-xs text-stone-400">
            Ask Genie for recommendations or add dishes from Explore.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {cart.restaurant && (
            <div className="rounded-2xl border border-orange-200/60 bg-gradient-to-r from-orange-50 via-amber-50/70 to-rose-50/60 px-3.5 py-2.5">
              <div className="text-xs font-bold uppercase tracking-wide text-orange-800">
                {cart.restaurant.name}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-stone-600">
                <span>{cart.restaurant.city}</span>
                {cart.estimatedEtaMinutes && (
                  <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                    • <Clock className="h-3 w-3" /> ~{cart.estimatedEtaMinutes} min (simulated)
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {cart.items.map((item) => (
              <div
                key={item.cartItemId}
                className="flex items-center justify-between gap-2 rounded-2xl border border-orange-100/70 bg-stone-50/70 p-3 transition hover:border-orange-200 hover:bg-white"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-stone-900">
                    {item.name}
                  </div>
                  <div className="text-xs text-stone-500">
                    ₹{item.unitPriceRupees} each •{" "}
                    <span className="font-semibold text-orange-700">
                      ₹{item.lineTotalRupees}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateQty(item.dishId, item.quantity - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-xl border border-orange-200 bg-white text-orange-700 hover:bg-orange-50"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-bold text-stone-900">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateQty(item.dishId, item.quantity + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-xl border border-orange-200 bg-white text-orange-700 hover:bg-orange-50"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 rounded-2xl bg-stone-50/80 p-3.5 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span>₹{cart.subtotalRupees}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Delivery Fee</span>
              <span className={cart.deliveryFeeRupees === 0 ? "font-semibold text-emerald-700" : ""}>
                {cart.deliveryFeeRupees === 0 ? "FREE" : `₹${cart.deliveryFeeRupees}`}
              </span>
            </div>
            <div className="flex justify-between border-t border-stone-200/70 pt-2 text-base font-extrabold text-stone-900">
              <span>Total</span>
              <span className="text-orange-700">₹{cart.totalRupees}</span>
            </div>
          </div>

          {cart.warnings.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                Policy Notices
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {cart.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {cart.requiresHighValueConfirmation && (
            <label className="flex cursor-pointer items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-950">
              <input
                type="checkbox"
                checked={highValueAck}
                onChange={(e) => {
                  setHighValueAck(e.target.checked);
                  setPreview(null);
                }}
                className="mt-0.5 accent-rose-600"
              />
              <span>
                I explicitly confirm this high-value order exceeding ₹2,000 (₹{cart.totalRupees}).
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {!preview ? (
            <button
              type="button"
              disabled={busy || !cart.isOrderable}
              onClick={handlePreview}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-stone-900 to-stone-800 px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:from-orange-600 hover:to-rose-500 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-amber-300" />
              {busy ? "Validating..." : "Preview Order & Confirm"}
            </button>
          ) : (
            <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Order Preview Verified
              </div>
              <div className="text-xs text-emerald-900/90">
                Deliver to: <span className="font-semibold">{preview.deliveryAddress}</span>
              </div>
              <div className="text-xs text-emerald-900/90">
                Total: <span className="font-bold">₹{preview.totalRupees}</span> • ETA ~{preview.estimatedEtaMinutes} min
              </div>
              <button
                type="button"
                disabled={
                  busy ||
                  (preview.requiresHighValueConfirmation && !highValueAck)
                }
                onClick={handlePlaceOrder}
                className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange-500/20 transition hover:brightness-105 disabled:opacity-50"
              >
                {busy ? "Placing Order..." : `Confirm & Place Order (₹${preview.totalRupees})`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
