/**
 * Distances and the visitor's saved location ("¿Dónde estás?").
 *
 * The location lives only in a cookie on the visitor's browser (never in Strapi), rounded
 * to about 100 m: plenty to sort events by distance, without keeping an exact address.
 */

export type Coordinates = {latitude: number; longitude: number};
export type UserLocation = Coordinates & {label: string};

export const LOCATION_COOKIE = "qs-ubicacion";
export const LOCATION_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

const EARTH_RADIUS_KM = 6371;
const STORED_DECIMALS = 3; // ≈ 100 m

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Round coordinates to the precision we store (≈ 100 m). */
export function roundCoordinates({latitude, longitude}: Coordinates): Coordinates {
  const factor = 10 ** STORED_DECIMALS;

  return {
    latitude: Math.round(latitude * factor) / factor,
    longitude: Math.round(longitude * factor) / factor,
  };
}

export function isValidCoordinates(value: Partial<Coordinates> | null | undefined): boolean {
  const {latitude, longitude} = value ?? {};

  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

/** Great-circle distance in kilometres (haversine). */
export function distanceKm(from: Coordinates, to: Coordinates): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

const kmFormat = new Intl.NumberFormat("es-AR", {maximumFractionDigits: 1});

/** "a 300 m", "a 2,4 km", "a 15 km". Distances to hidden locations are rough, so say "a ~". */
export function formatDistance(km: number, approximate = false): string {
  const prefix = approximate ? "a ~" : "a ";

  if (km < 1) return `${prefix}${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  if (km < 10) return `${prefix}${kmFormat.format(km)} km`;

  return `${prefix}${Math.round(km)} km`;
}

type Locatable = {latitude?: number | null; longitude?: number | null};

/** Distance from `from` to a thing with coordinates, or null when it has none. */
export function distanceTo(from: Coordinates | null, to: Locatable): number | null {
  if (!from || to.latitude == null || to.longitude == null) return null;

  return distanceKm(from, {latitude: to.latitude, longitude: to.longitude});
}

/** Closest first; things without coordinates go last, in their original order. */
export function sortByDistance<T extends Locatable>(items: T[], from: Coordinates): T[] {
  return items
    .map((item, index) => ({item, index, km: distanceTo(from, item)}))
    .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || a.index - b.index)
    .map(({item}) => item);
}

/** Only the things at most `km` from `from`; things without coordinates are left out. */
export function withinKm<T extends Locatable>(items: T[], from: Coordinates, km: number): T[] {
  return items.filter((item) => (distanceTo(from, item) ?? Infinity) <= km);
}

export function serializeUserLocation(location: UserLocation): string {
  const {latitude, longitude} = roundCoordinates(location);

  return JSON.stringify({latitude, longitude, label: location.label.slice(0, 80)});
}

/** The location saved in the cookie, or null when missing or tampered with. */
export function parseUserLocation(value: string | null | undefined): UserLocation | null {
  if (!value) return null;

  try {
    const parsed = JSON.parse(value);

    if (!isValidCoordinates(parsed) || typeof parsed.label !== "string") return null;

    return {
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      label: parsed.label.slice(0, 80),
    };
  } catch {
    return null;
  }
}
