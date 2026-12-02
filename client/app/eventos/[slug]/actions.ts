"use server";

import {auth} from "@clerk/nextjs/server";

import {StrapiError, setAttendance} from "@/lib/strapi-server";

export type AttendanceResult = {ok: true; going: boolean} | {ok: false; message: string};

/** "Voy" / "Ya no voy" for the signed-in user. Strapi checks the event is still open. */
export async function setGoing(documentId: string, going: boolean): Promise<AttendanceResult> {
  const {userId} = await auth();

  if (!userId) return {ok: false, message: "Tenés que ingresar para sumarte"};

  try {
    const state = await setAttendance(userId, String(documentId), going === true);

    return {ok: true, going: state.going};
  } catch (error) {
    if (error instanceof StrapiError) {
      // "Este evento ya pasó" / "Este evento se suspendió"
      if (error.status === 400 && error.fieldErrors.event) {
        return {ok: false, message: error.fieldErrors.event};
      }
      if (error.status === 403) return {ok: false, message: "Organizás este evento"};
      if (error.status === 404) return {ok: false, message: "No encontramos el evento"};
    }

    console.error("Saving attendance failed", error);

    return {ok: false, message: "No pudimos guardar tu respuesta. Probá de nuevo en un rato."};
  }
}
