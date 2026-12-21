export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new Error(`Invalid rupee amount: ${rupees}`);
  }
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatInr(paise: number): string {
  const rupees = paiseToRupees(paise);
  return `₹${rupees.toFixed(rupees % 1 === 0 ? 0 : 2)}`;
}

/**
 * Deterministic delivery fee policy (integer paise):
 * - Free delivery for orders >= ₹499 (49,900 paise)
 * - Otherwise ₹25 base + ₹5/km (capped at ₹60 = 6,000 paise)
 */
export function calculateDeliveryFeePaise(
  subtotalPaise: number,
  distanceKm: number | null,
): number {
  if (subtotalPaise <= 0) return 0;
  if (subtotalPaise >= 49_900) return 0;
  const km = distanceKm !== null && Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 3;
  const fee = 2500 + Math.round(km) * 500;
  return Math.min(fee, 6000);
}
