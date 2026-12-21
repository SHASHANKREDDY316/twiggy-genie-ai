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
    <div className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-orange-600" />
          <h3 className="font-display text-base font-bold text-stone-900">
            Live Cart
          </h3>
        </div>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            disabled={busy}
            className="flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {!cart || cart.items.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm font-medium text-stone-500">Your cart is empty</p>
          <p className="mt-1 text-xs text-stone-400">
            Ask Genie for recommendations or add dishes from Explore.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {cart.restaurant && (
            <div className="rounded-xl bg-orange-50/70 px-3 py-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-orange-700">
                {cart.restaurant.name}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-stone-600">
                <span>{cart.restaurant.city}</span>
                {cart.estimatedEtaMinutes && (
                  <span className="inline-flex items-center gap-1">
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
                className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/60 p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-stone-900">
                    {item.name}
                  </div>
                  <div className="text-xs text-stone-500">
                    ₹{item.unitPriceRupees} each • ₹{item.lineTotalRupees}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateQty(item.dishId, item.quantity - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-semibold">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateQty(item.dishId, item.quantity + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 border-t border-stone-100 pt-3 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span>₹{cart.subtotalRupees}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Delivery Fee</span>
              <span>
                {cart.deliveryFeeRupees === 0 ? "FREE" : `₹${cart.deliveryFeeRupees}`}
              </span>
            </div>
            <div className="flex justify-between pt-1 text-base font-bold text-stone-900">
              <span>Total</span>
              <span>₹{cart.totalRupees}</span>
            </div>
          </div>

          {cart.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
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
            <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-950">
              <input
                type="checkbox"
                checked={highValueAck}
                onChange={(e) => {
                  setHighValueAck(e.target.checked);
                  setPreview(null);
                }}
                className="mt-0.5 accent-orange-600"
              />
              <span>
                I explicitly confirm this high-value order exceeding ₹2,000 (₹{cart.totalRupees}).
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {!preview ? (
            <button
              type="button"
              disabled={busy || !cart.isOrderable}
              onClick={handlePreview}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-orange-400" />
              {busy ? "Validating..." : "Preview Order & Confirm"}
            </button>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Order Preview Verified
              </div>
              <div className="text-xs text-emerald-900/90">
                Deliver to: <span className="font-medium">{preview.deliveryAddress}</span>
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
                className="w-full rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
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
