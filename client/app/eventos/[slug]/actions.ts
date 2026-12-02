"use server";

import {auth} from "@clerk/nextjs/server";

import type {LocationRequestStatus} from "@/lib/strapi";

import {
  StrapiError,
  requestLocation,
  reviewLocationRequest,
  setAttendance,
  withdrawLocationRequest,
} from "@/lib/strapi-server";

export type ActionResult = {ok: true} | {ok: false; message: string};

const GENERIC_ERROR = "No pudimos guardar tu respuesta. Probá de nuevo en un rato.";

/**
 * Turn a Strapi error into a message for the visitor. Strapi explains 400s in Spanish
 * (e.g. "Este evento ya pasó"); the rest get `messages` or a generic one.
 */
function failure(error: unknown, messages: Partial<Record<number, string>>): ActionResult {
  if (error instanceof StrapiError) {
    const reason = error.status === 400 ? Object.values(error.fieldErrors)[0] : undefined;
    const message = reason ?? messages[error.status];

    if (message) return {ok: false, message};
  }

  console.error("Event action failed", error);

  return {ok: false, message: GENERIC_ERROR};
}

/** "Voy" / "Ya no voy" for the signed-in user. Strapi checks the event is still open. */
export async function setGoing(
  documentId: string,
  going: boolean,
  /** Show their name in the list. Left out: keep the current choice (new attendees: no). */
  announce?: boolean,
): Promise<ActionResult> {
  const {userId} = await auth();

  if (!userId) return {ok: false, message: "Tenés que ingresar para sumarte"};

  try {
    await setAttendance(
      userId,
      String(documentId),
      going === true,
      typeof announce === "boolean" ? announce : undefined,
    );

    return {ok: true};
  } catch (error) {
    return failure(error, {403: "Organizás este evento", 404: "No encontramos el evento"});
  }
}

/** Ask the organizer for a hidden address. */
export async function askForLocation(documentId: string): Promise<ActionResult> {
  const {userId} = await auth();

  if (!userId) return {ok: false, message: "Tenés que ingresar para pedir la dirección"};

  try {
    await requestLocation(userId, String(documentId));

    return {ok: true};
  } catch (error) {
    return failure(error, {403: "Organizás este evento", 404: "No encontramos el evento"});
  }
}

/** Take back a pending request for a hidden address. */
export async function cancelLocationRequest(documentId: string): Promise<ActionResult> {
  const {userId} = await auth();

  if (!userId) return {ok: false, message: "Tenés que ingresar para cancelar el pedido"};

  try {
    await withdrawLocationRequest(userId, String(documentId));

    return {ok: true};
  } catch (error) {
    return failure(error, {404: "No encontramos el evento"});
  }
}

/** The organizer approves or turns down a request for their event's address. */
export async function reviewRequest(
  requestDocumentId: string,
  status: Exclude<LocationRequestStatus, "pending">,
): Promise<ActionResult> {
  const {userId} = await auth();

  if (!userId) return {ok: false, message: "Tenés que ingresar para responder pedidos"};
  if (status !== "approved" && status !== "rejected") {
    return {ok: false, message: "Opción inválida"};
  }

  try {
    await reviewLocationRequest(userId, String(requestDocumentId), status);

    return {ok: true};
  } catch (error) {
    return failure(error, {
      403: "Solo quien organiza el evento puede responder",
      404: "Ese pedido ya no existe",
    });
  }
}
