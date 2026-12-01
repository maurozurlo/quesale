import "server-only";

import type {Media} from "./strapi";

import {STRAPI_URL} from "./strapi";

/**
 * Calls to Strapi that need the server-side API token (profile sync/update, uploads).
 * Never import this from client components: the token must stay on the server.
 */

export type Profile = {
  id: number;
  documentId: string;
  username: string;
  fullname: string | null;
  age: number | null;
  gender: {documentId: string; name: string} | null;
  categories: {id: number; documentId: string; name: string}[];
  links: {documentId?: string; name: string; url: string}[];
  avatar: (Media & {id: number}) | null;
};

export type ProfileInput = {
  username: string;
  fullname: string;
  age: number | string;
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

async function strapiFetch<T>(path: string, init: RequestInit): Promise<T> {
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
