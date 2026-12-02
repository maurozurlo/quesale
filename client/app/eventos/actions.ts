"use server";

import {auth} from "@clerk/nextjs/server";

import {fromDateTimeLocal} from "@/lib/date";
import {StrapiError, createEvent, updateEvent} from "@/lib/strapi-server";

/** What the event form sends. `date` is the <input type="datetime-local"> value. */
export type EventFormInput = {
  title: string;
  description: string;
  date: string;
  location: string;
  hidden_location: boolean;
  /** "" = not specified */
  price: string | number;
  isFree: boolean;
  categories: string[];
  poster: number | null;
  canceled: boolean;
};

export type SaveEventResult =
  {ok: true; slug: string} | {ok: false; message: string; fieldErrors?: Record<string, string>};

/**
 * Create an event (`documentId` null) or update one of the signed-in user's events.
 * Strapi validates every field again and checks who organizes it.
 */
export async function saveEvent(
  documentId: string | null,
  input: EventFormInput,
): Promise<SaveEventResult> {
  const {userId} = await auth();

  if (!userId) return {ok: false, message: "Tenés que ingresar para publicar eventos"};

  const price = input.isFree ? 0 : String(input.price ?? "").trim();
  const data = {
    title: String(input.title ?? ""),
    description: String(input.description ?? ""),
    date: fromDateTimeLocal(String(input.date ?? "")),
    location: String(input.location ?? ""),
    hidden_location: input.hidden_location === true,
    price: price === "" ? null : Number(price),
    categories: Array.isArray(input.categories) ? input.categories.map(String) : [],
    poster: input.poster ? Number(input.poster) : null,
    canceled: input.canceled === true,
  };

  try {
    const event = documentId
      ? await updateEvent(userId, documentId, data)
      : await createEvent(userId, data);

    return {ok: true, slug: event.slug};
  } catch (error) {
    if (error instanceof StrapiError && error.status === 400) {
      return {ok: false, message: "Revisá los campos marcados", fieldErrors: error.fieldErrors};
    }
    if (error instanceof StrapiError && error.status === 403) {
      return {
        ok: false,
        message: documentId
          ? "Solo quien organiza el evento puede editarlo"
          : "Para publicar eventos, elegí “Organizo eventos” o “¡Las dos cosas!” en tu perfil",
      };
    }

    console.error("Saving the event failed", error);

    return {ok: false, message: "No pudimos guardar el evento. Probá de nuevo en un rato."};
  }
}
