import "server-only";

import {cookies} from "next/headers";

import {LOCATION_COOKIE, type UserLocation, parseUserLocation} from "./geo";

/** The visitor's saved location ("¿Dónde estás?"), or null when they haven't shared one. */
export async function getUserLocation(): Promise<UserLocation | null> {
  return parseUserLocation((await cookies()).get(LOCATION_COOKIE)?.value);
}
