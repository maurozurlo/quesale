import {auth} from "@clerk/nextjs/server";
import {beforeEach, describe, expect, it, vi} from "vitest";

import {
  StrapiError,
  requestLocation,
  reviewLocationRequest,
  setAttendance,
  withdrawLocationRequest,
} from "@/lib/strapi-server";

import {askForLocation, cancelLocationRequest, reviewRequest, setGoing} from "./actions";

vi.mock("@clerk/nextjs/server", () => ({auth: vi.fn()}));
vi.mock("@/lib/strapi-server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/strapi-server")>()),
  setAttendance: vi.fn(),
  requestLocation: vi.fn(),
  withdrawLocationRequest: vi.fn(),
  reviewLocationRequest: vi.fn(),
}));

const signedInAs = (userId: string | null) =>
  vi.mocked(auth).mockResolvedValue({userId} as Awaited<ReturnType<typeof auth>>);

const GENERIC = "No pudimos guardar tu respuesta. Probá de nuevo en un rato.";

beforeEach(() => {
  vi.mocked(setAttendance).mockReset();
  vi.mocked(requestLocation).mockReset();
  vi.mocked(withdrawLocationRequest).mockReset();
  vi.mocked(reviewLocationRequest).mockReset();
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
    vi.mocked(setAttendance).mockResolvedValue({} as never);

    expect(await setGoing("ev1", true)).toEqual({ok: true});
    expect(setAttendance).toHaveBeenCalledWith("user_1", "ev1", true, undefined);
  });

  it("passes on whether to show the name", async () => {
    signedInAs("user_1");
    vi.mocked(setAttendance).mockResolvedValue({} as never);

    await setGoing("ev1", true, true);
    await setGoing("ev1", true, false);
    await setGoing("ev1", true, "yes" as never);

    expect(vi.mocked(setAttendance).mock.calls.map((call) => call[3])).toEqual([
      true,
      false,
      undefined,
    ]);
  });

  it("explains why the event is closed", async () => {
    signedInAs("user_1");
    vi.mocked(setAttendance).mockRejectedValue(
      new StrapiError(400, "Event is closed", {event: "Este evento ya pasó"}),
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

    expect(await setGoing("ev1", true)).toEqual({ok: false, message: GENERIC});
  });
});

describe("askForLocation", () => {
  it("requires a signed-in user", async () => {
    signedInAs(null);

    expect(await askForLocation("ev1")).toEqual({
      ok: false,
      message: "Tenés que ingresar para pedir la dirección",
    });
    expect(requestLocation).not.toHaveBeenCalled();
  });

  it("asks for the Clerk user", async () => {
    signedInAs("user_1");
    vi.mocked(requestLocation).mockResolvedValue({} as never);

    expect(await askForLocation("ev1")).toEqual({ok: true});
    expect(requestLocation).toHaveBeenCalledWith("user_1", "ev1");
  });

  it("passes on Strapi's reason", async () => {
    signedInAs("user_1");
    vi.mocked(requestLocation).mockRejectedValue(
      new StrapiError(400, "The address is public", {
        event: "La dirección de este evento ya es pública",
      }),
    );

    expect(await askForLocation("ev1")).toEqual({
      ok: false,
      message: "La dirección de este evento ya es pública",
    });
  });
});

describe("cancelLocationRequest", () => {
  it("withdraws for the Clerk user", async () => {
    signedInAs("user_1");
    vi.mocked(withdrawLocationRequest).mockResolvedValue({} as never);

    expect(await cancelLocationRequest("ev1")).toEqual({ok: true});
    expect(withdrawLocationRequest).toHaveBeenCalledWith("user_1", "ev1");
  });

  it("explains that answered requests stay", async () => {
    signedInAs("user_1");
    vi.mocked(withdrawLocationRequest).mockRejectedValue(
      new StrapiError(400, "Only pending", {request: "El organizador ya respondió tu pedido"}),
    );

    expect(await cancelLocationRequest("ev1")).toEqual({
      ok: false,
      message: "El organizador ya respondió tu pedido",
    });
  });
});

describe("reviewRequest", () => {
  it("answers for the Clerk user", async () => {
    signedInAs("user_1");
    vi.mocked(reviewLocationRequest).mockResolvedValue({} as never);

    expect(await reviewRequest("req1", "approved")).toEqual({ok: true});
    expect(reviewLocationRequest).toHaveBeenCalledWith("user_1", "req1", "approved");
  });

  it("refuses anything but approve or reject", async () => {
    signedInAs("user_1");

    expect(await reviewRequest("req1", "pending" as never)).toEqual({
      ok: false,
      message: "Opción inválida",
    });
    expect(reviewLocationRequest).not.toHaveBeenCalled();
  });

  it.each([
    [403, "Solo quien organiza el evento puede responder"],
    [404, "Ese pedido ya no existe"],
  ])("maps a %i from Strapi", async (status, message) => {
    signedInAs("user_1");
    vi.mocked(reviewLocationRequest).mockRejectedValue(new StrapiError(status, "nope"));

    expect(await reviewRequest("req1", "rejected")).toEqual({ok: false, message});
  });
});
