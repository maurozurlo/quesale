import {auth} from "@clerk/nextjs/server";
import {beforeEach, describe, expect, it, vi} from "vitest";

import {StrapiError, setAttendance} from "@/lib/strapi-server";

import {setGoing} from "./actions";

vi.mock("@clerk/nextjs/server", () => ({auth: vi.fn()}));
vi.mock("@/lib/strapi-server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/strapi-server")>()),
  setAttendance: vi.fn(),
}));

const signedInAs = (userId: string | null) =>
  vi.mocked(auth).mockResolvedValue({userId} as Awaited<ReturnType<typeof auth>>);

beforeEach(() => {
  vi.mocked(setAttendance).mockReset();
});

describe("setGoing", () => {
  it("requires a signed-in user", async () => {
    signedInAs(null);

    expect(await setGoing("ev1", true)).toEqual({
      ok: false,
      message: "Tenés que ingresar para sumarte",
    });
    expect(setAttendance).not.toHaveBeenCalled();
  });

  it("saves the answer for the Clerk user", async () => {
    signedInAs("user_1");
    vi.mocked(setAttendance).mockResolvedValue({going: true, isOrganizer: false});

    expect(await setGoing("ev1", true)).toEqual({ok: true, going: true});
    expect(setAttendance).toHaveBeenCalledWith("user_1", "ev1", true);
  });

  it("explains why the event is closed", async () => {
    signedInAs("user_1");
    vi.mocked(setAttendance).mockRejectedValue(
      new StrapiError(400, "Attendance is closed", {event: "Este evento ya pasó"}),
    );

    expect(await setGoing("ev1", false)).toEqual({ok: false, message: "Este evento ya pasó"});
  });

  it.each([
    [403, "Organizás este evento"],
    [404, "No encontramos el evento"],
  ])("maps a %i from Strapi", async (status, message) => {
    signedInAs("user_1");
    vi.mocked(setAttendance).mockRejectedValue(new StrapiError(status, "nope"));

    expect(await setGoing("ev1", true)).toEqual({ok: false, message});
  });

  it("hides other errors behind a generic message", async () => {
    signedInAs("user_1");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(setAttendance).mockRejectedValue(new Error("boom"));

    expect(await setGoing("ev1", true)).toEqual({
      ok: false,
      message: "No pudimos guardar tu respuesta. Probá de nuevo en un rato.",
    });
  });
});
