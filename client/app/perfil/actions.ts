"use server";

import {auth} from "@clerk/nextjs/server";

import type {EventRole} from "@/lib/strapi";

import {type ProfileInput, StrapiError, updateProfile} from "@/lib/strapi-server";

const EVENT_ROLES: EventRole[] = ["attendee", "organizer", "both"];

export type SaveProfileResult =
  {ok: true; username: string} | {ok: false; message: string; fieldErrors?: Record<string, string>};

/** Save the signed-in user's profile. Strapi validates every field again. */
export async function saveProfile(input: ProfileInput): Promise<SaveProfileResult> {
  const {userId} = await auth();

  if (!userId) return {ok: false, message: "Tenés que ingresar para guardar tu perfil"};

  try {
    const profile = await updateProfile(userId, {
      username: String(input.username ?? ""),
      fullname: String(input.fullname ?? ""),
      age: Number(input.age),
      eventRole: EVENT_ROLES.includes(input.eventRole as EventRole) ? input.eventRole : null,
      gender: input.gender || null,
      categories: Array.isArray(input.categories) ? input.categories.map(String) : [],
      links: Array.isArray(input.links)
        ? input.links.map(({name, url}) => ({name: String(name), url: String(url)}))
        : [],
      avatar: input.avatar ? Number(input.avatar) : null,
    });

    return {ok: true, username: profile.username};
  } catch (error) {
    if (error instanceof StrapiError && error.status === 400) {
      return {ok: false, message: "Revisá los campos marcados", fieldErrors: error.fieldErrors};
    }

    console.error("Saving the profile failed", error);

    return {ok: false, message: "No pudimos guardar tu perfil. Probá de nuevo en un rato."};
  }
}
