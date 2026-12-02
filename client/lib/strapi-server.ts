import "server-only";

import type {EventRole, LocationRequestStatus, Media} from "./strapi";

import {STRAPI_URL} from "./strapi";

/**
 * Calls to Strapi that need the server-side API token (profiles, organizers' events,
 * attendance, place lookups, uploads). Never import this from client components: the token
 * must stay on the server.
 */

export type Profile = {
  id: number;
  documentId: string;
  username: string;
  fullname: string | null;
  age: number | null;
  eventRole: EventRole | null;
  gender: {documentId: string; name: string} | null;
  categories: {id: number; documentId: string; name: string}[];
  links: {documentId?: string; name: string; url: string}[];
  avatar: (Media & {id: number}) | null;
};

export type ProfileInput = {
  username: string;
  fullname: string;
  age: number | string;
  eventRole: EventRole | null;
  gender: string | null;
  categories: string[];
  links: {name: string; url: string}[];
  avatar: number | null;
};

/** A Strapi error response, with per-field messages when Strapi validation failed. */
export class StrapiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

function apiToken() {
  const token = process.env.STRAPI_API_TOKEN;

  if (!token) {
    throw new Error(
      "STRAPI_API_TOKEN is not set. Run `npm --prefix server run token:client` to create it.",
    );
  }

  return token;
}

async function strapiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${STRAPI_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {Authorization: `Bearer ${apiToken()}`, ...init.headers},
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);

    throw new StrapiError(
      res.status,
      body?.error?.message ?? `Strapi request failed: ${res.status} (${path})`,
      body?.error?.details?.errors ?? {},
    );
  }

  return res.json() as Promise<T>;
}

const json = (body: unknown): RequestInit => ({
  body: JSON.stringify(body),
  headers: {"Content-Type": "application/json"},
});

/**
 * Get the Strapi profile for a Clerk user. Pass `create` details to link an existing
 * account with the same email, or create the profile, when there is none yet.
 * Returns null when there is no profile and nothing should be created.
 */
export async function syncProfile(
  clerkId: string,
  create?: {email: string | null; username: string | null; name: string | null},
): Promise<Profile | null> {
  try {
    const {data} = await strapiFetch<{data: Profile}>("/api/profile/sync", {
      method: "POST",
      ...json(create ? {clerkId, create: true, ...create} : {clerkId}),
    });

    return data;
  } catch (error) {
    if (error instanceof StrapiError && error.status === 404) return null;
    throw error;
  }
}

export async function updateProfile(clerkId: string, data: ProfileInput): Promise<Profile> {
  const {data: profile} = await strapiFetch<{data: Profile}>("/api/profile", {
    method: "PUT",
    ...json({clerkId, data}),
  });

  return profile;
}

// ---------------------------------------------------------------------------
// Organizers' events
// ---------------------------------------------------------------------------

/** An event as its organizer edits it: the address is included even when hidden. */
export type EditableEvent = {
  id: number;
  documentId: string;
  slug: string;
  title: string;
  description: string;
  date: string | null;
  location: string;
  area: string | null;
  latitude: number | null;
  longitude: number | null;
  hidden_location: boolean;
  price: number | null;
  canceled: boolean;
  categories: {id: number; documentId: string; name: string}[];
  poster: (Media & {id: number}) | null;
};

export type EventInput = {
  title: string;
  description: string;
  /** ISO date */
  date: string | null;
  location: string;
  hidden_location: boolean;
  /** null: not specified; 0: free */
  price: number | null;
  categories: string[];
  poster: number | null;
  canceled?: boolean;
};

/**
 * One of the Clerk user's events, for the edit form. Null when it doesn't exist or
 * someone else organizes it.
 */
export async function getOrganizerEvent(
  clerkId: string,
  documentId: string,
): Promise<EditableEvent | null> {
  const query = new URLSearchParams({clerkId});

  try {
    const {data} = await strapiFetch<{data: EditableEvent}>(
      `/api/organizer/events/${encodeURIComponent(documentId)}?${query}`,
    );

    return data;
  } catch (error) {
    if (error instanceof StrapiError && (error.status === 403 || error.status === 404)) return null;
    throw error;
  }
}

export async function createEvent(clerkId: string, data: EventInput): Promise<EditableEvent> {
  const {data: event} = await strapiFetch<{data: EditableEvent}>("/api/organizer/events", {
    method: "POST",
    ...json({clerkId, data}),
  });

  return event;
}

export async function updateEvent(
  clerkId: string,
  documentId: string,
  data: EventInput,
): Promise<EditableEvent> {
  const {data: event} = await strapiFetch<{data: EditableEvent}>(
    `/api/organizer/events/${encodeURIComponent(documentId)}`,
    {method: "PUT", ...json({clerkId, data})},
  );

  return event;
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

export type {LocationRequestStatus};

/** What the signed-in user sees and can do on an event. */
export type ViewerState = {
  /** Always true for the organizer. */
  going: boolean;
  /** Their name shows in the list. Always true for the organizer. */
  announced: boolean;
  isOrganizer: boolean;
  /** Their request for a hidden address, if they made one. */
  locationRequest: {documentId: string; status: LocationRequestStatus} | null;
  /** The exact address: only for the organizer and approved requesters. */
  location: {location: string | null; latitude: number | null; longitude: number | null} | null;
};

/** Null when the event isn't published or the Clerk user has no profile yet. */
export async function getViewerState(
  clerkId: string,
  documentId: string,
): Promise<ViewerState | null> {
  try {
    const {data} = await strapiFetch<{data: ViewerState}>(
      `/api/attendance/events/${encodeURIComponent(documentId)}?${new URLSearchParams({clerkId})}`,
    );

    return data;
  } catch (error) {
    if (error instanceof StrapiError && error.status === 404) return null;
    throw error;
  }
}

/** Join (`going`) or leave the event's participants. */
export async function setAttendance(
  clerkId: string,
  documentId: string,
  going: boolean,
  /** Show the name in the list. Left out: keep the current choice (new attendees: no). */
  announce?: boolean,
): Promise<ViewerState> {
  const {data} = await strapiFetch<{data: ViewerState}>(
    `/api/attendance/events/${encodeURIComponent(documentId)}`,
    {method: "PUT", ...json({clerkId, going, announce})},
  );

  return data;
}

/** Ask the organizer of a hidden-address event for the address. */
export async function requestLocation(clerkId: string, documentId: string): Promise<ViewerState> {
  const {data} = await strapiFetch<{data: ViewerState}>(
    `/api/attendance/events/${encodeURIComponent(documentId)}/location-request`,
    {method: "POST", ...json({clerkId})},
  );

  return data;
}

/** Take back a pending location request. */
export async function withdrawLocationRequest(
  clerkId: string,
  documentId: string,
): Promise<ViewerState> {
  const {data} = await strapiFetch<{data: ViewerState}>(
    `/api/attendance/events/${encodeURIComponent(documentId)}/location-request?${new URLSearchParams({clerkId})}`,
    {method: "DELETE"},
  );

  return data;
}

/** A request for a hidden address, as the event's organizer sees it. */
export type LocationRequest = {
  documentId: string;
  status: LocationRequestStatus;
  createdAt: string;
  requester: {username: string; avatar: Media} | null;
};

/** Requests for one of the organizer's events, pending first. */
export async function getLocationRequests(
  clerkId: string,
  documentId: string,
): Promise<LocationRequest[]> {
  const {data} = await strapiFetch<{data: LocationRequest[]}>(
    `/api/organizer/events/${encodeURIComponent(documentId)}/location-requests?${new URLSearchParams({clerkId})}`,
  );

  return data;
}

export async function reviewLocationRequest(
  clerkId: string,
  requestDocumentId: string,
  status: Exclude<LocationRequestStatus, "pending">,
): Promise<LocationRequest> {
  const {data} = await strapiFetch<{data: LocationRequest}>(
    `/api/organizer/location-requests/${encodeURIComponent(requestDocumentId)}`,
    {method: "PUT", ...json({clerkId, status})},
  );

  return data;
}

// ---------------------------------------------------------------------------
// Places (OpenStreetMap, through Strapi's rate-limited geocoder)
// ---------------------------------------------------------------------------

export type Place = {
  latitude: number;
  longitude: number;
  area: string | null;
  label: string | null;
};

/** A barrio or address → coordinates. Null when nothing matches. */
export async function searchPlace(query: string): Promise<Place | null> {
  try {
    const {data} = await strapiFetch<{data: Place}>(
      `/api/geo/search?${new URLSearchParams({q: query})}`,
    );

    return data;
  } catch (error) {
    if (error instanceof StrapiError && error.status === 404) return null;
    throw error;
  }
}

/** The barrio at a point. Null when unknown. */
export async function reversePlace(
  latitude: number,
  longitude: number,
): Promise<Pick<Place, "area" | "label"> | null> {
  try {
    const {data} = await strapiFetch<{data: Pick<Place, "area" | "label">}>(
      `/api/geo/reverse?${new URLSearchParams({lat: String(latitude), lng: String(longitude)})}`,
    );

    return data;
  } catch (error) {
    if (error instanceof StrapiError && error.status === 404) return null;
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Uploads
// ---------------------------------------------------------------------------

/** Upload one file to Strapi's media library. */
export async function uploadFile(file: File): Promise<{id: number; url: string}> {
  const body = new FormData();

  body.append("files", file, file.name);

  const [uploaded] = await strapiFetch<{id: number; url: string}[]>("/api/upload", {
    method: "POST",
    body,
  });

  return {id: uploaded.id, url: uploaded.url};
}
