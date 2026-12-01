import "server-only";

import {auth, currentUser} from "@clerk/nextjs/server";
import {cache} from "react";

import {type Profile, syncProfile} from "./strapi-server";

/**
 * The Strapi profile of the signed-in Clerk user, created on first use.
 * Cached per request, so the navbar and the page share one lookup.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const {userId} = await auth();

  if (!userId) return null;

  // Fast path: the profile already exists (no Clerk API call needed).
  const existing = await syncProfile(userId);

  if (existing) return existing;

  // First visit: create the profile from the Clerk user. Only a verified email is passed,
  // since Strapi uses it to link a pre-existing account with the same address.
  const user = await currentUser();

  if (!user) return null;

  const primaryEmail = user.primaryEmailAddress;
  const email =
    primaryEmail?.verification?.status === "verified" ? primaryEmail.emailAddress : null;
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");

  return syncProfile(userId, {email, username: user.username, name: fullName || null});
});
