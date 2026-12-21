const EARTH_RADIUS_KM = 6371;
// Documented urban food-delivery effective speed assumption (Bengaluru/Mumbai traffic average)
export const EFFECTIVE_DELIVERY_SPEED_KMH = 18;
export const PICKUP_HANDOFF_BUFFER_MINUTES = 4;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export interface EtaEstimate {
  preparationMinutes: number;
  travelMinutes: number;
  distanceKm: number | null;
  totalMinutes: number;
  isSimulated: true;
  assumption: string;
  conservativeFallbackUsed: boolean;
}

/**
 * Simulated delivery ETA:
 * estimated ETA = preparation time + Haversine travel time (18 km/h effective urban speed) + 4 min handoff buffer.
 * Conservatively falls back to 20 min prep / 15 min travel when source metadata is missing.
 */
export function calculateSimulatedEta(params: {
  preparationMinutes: number | null | undefined;
  userLat?: number | null;
  userLon?: number | null;
  restaurantLat?: number | null;
  restaurantLon?: number | null;
}): EtaEstimate {
  let conservativeFallbackUsed = false;

  const prep =
    params.preparationMinutes !== null &&
    params.preparationMinutes !== undefined &&
    Number.isFinite(params.preparationMinutes) &&
    params.preparationMinutes > 0
      ? Math.round(params.preparationMinutes)
      : (() => {
          conservativeFallbackUsed = true;
          return 20;
        })();

  let distanceKm: number | null = null;
  let travelMinutes: number;

  if (
    params.userLat != null &&
    params.userLon != null &&
    params.restaurantLat != null &&
    params.restaurantLon != null &&
    Number.isFinite(params.userLat) &&
    Number.isFinite(params.userLon) &&
    Number.isFinite(params.restaurantLat) &&
    Number.isFinite(params.restaurantLon)
  ) {
    distanceKm = haversineDistanceKm(
      params.userLat,
      params.userLon,
      params.restaurantLat,
      params.restaurantLon,
    );
    travelMinutes = Math.max(
      5,
      Math.ceil((distanceKm / EFFECTIVE_DELIVERY_SPEED_KMH) * 60) +
        PICKUP_HANDOFF_BUFFER_MINUTES,
    );
  } else {
    conservativeFallbackUsed = true;
    travelMinutes = 15 + PICKUP_HANDOFF_BUFFER_MINUTES;
  }

  return {
    preparationMinutes: prep,
    travelMinutes,
    distanceKm,
    totalMinutes: prep + travelMinutes,
    isSimulated: true,
    assumption:
      "Simulated ETA: preparation_minutes + Haversine travel at 18 km/h urban speed + 4 min handoff buffer",
    conservativeFallbackUsed,
  };
}
