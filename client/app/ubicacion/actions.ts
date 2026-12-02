"use server";

import {cookies} from "next/headers";

import {
  LOCATION_COOKIE,
  LOCATION_MAX_AGE,
  type UserLocation,
  isValidCoordinates,
  roundCoordinates,
  serializeUserLocation,
} from "@/lib/geo";
import {reversePlace, searchPlace} from "@/lib/strapi-server";

export type LocateResult = {ok: true; label: string} | {ok: false; message: string};

const MAX_QUERY_LENGTH = 100;

async function remember(location: UserLocation) {
  (await cookies()).set(LOCATION_COOKIE, serializeUserLocation(location), {
    maxAge: LOCATION_MAX_AGE,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

const UNAVAILABLE = "No pudimos buscar la ubicación. Probá de nuevo en un rato.";

/**
 * "Usar mi ubicación": the browser's coordinates, rounded to about 100 m before they leave
 * this server (to Strapi and OpenStreetMap, only to name the barrio).
 */
export async function locateByCoordinates(
  latitude: number,
  longitude: number,
): Promise<LocateResult> {
  const coordinates = {latitude: Number(latitude), longitude: Number(longitude)};

  if (!isValidCoordinates(coordinates)) return {ok: false, message: "Ubicación inválida"};

  const rounded = roundCoordinates(coordinates);
  let label = "tu ubicación";

  try {
    const place = await reversePlace(rounded.latitude, rounded.longitude);

    if (place?.label) label = place.label;
  } catch (error) {
    // The coordinates are enough to sort by distance; the barrio name is a nicety.
    console.error("Reverse geocoding failed", error);
  }

  await remember({...rounded, label});

  return {ok: true, label};
}

/** A barrio or address typed by the visitor. */
export async function locateByQuery(query: string): Promise<LocateResult> {
  const q = String(query ?? "")
    .trim()
    .slice(0, MAX_QUERY_LENGTH);

  if (q.length < 2) return {ok: false, message: "Escribí un barrio o una dirección"};

  try {
    const place = await searchPlace(q);

    if (!place)
      return {ok: false, message: `No encontramos "${q}". Probá con otro barrio o dirección.`};

    const label =
      place.area && !q.toLowerCase().includes(place.area.toLowerCase())
        ? `${q} (${place.area})`
        : q;

    await remember({latitude: place.latitude, longitude: place.longitude, label});

    return {ok: true, label};
  } catch (error) {
    console.error("Geocoding failed", error);

    return {ok: false, message: UNAVAILABLE};
  }
}

export async function forgetLocation(): Promise<void> {
  (await cookies()).delete(LOCATION_COOKIE);
}
