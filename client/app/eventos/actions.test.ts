import {auth} from "@clerk/nextjs/server";
import {beforeEach, describe, expect, it, vi} from "vitest";

import {StrapiError, createEvent, updateEvent} from "@/lib/strapi-server";

import {type EventFormInput, saveEvent} from "./actions";

vi.mock("@clerk/nextjs/server", () => ({auth: vi.fn()}));
vi.mock("@/lib/strapi-server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/strapi-server")>()),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
}));

const signedInAs = (userId: string | null) =>
  vi.mocked(auth).mockResolvedValue({userId} as Awaited<ReturnType<typeof auth>>);

const input: EventFormInput = {
  title: "Ciclo Eclipse",
  description: "Bandas en vivo",
  date: "2030-07-19T21:00",
  location: "Estados Unidos 523",
  hidden_location: false,
  price: "1500",
  isFree: false,
  categories: ["musica"],
  poster: null,
  canceled: false,
};

beforeEach(() => {
  vi.mocked(createEvent).mockReset();
  vi.mocked(updateEvent).mockReset();
});

describe("saveEvent", () => {
  it("requires a signed-in user", async () => {
    signedInAs(null);

    expect(await saveEvent(null, input)).toEqual({
      ok: false,
      message: "Tenés que ingresar para publicar eventos",
    });
    expect(createEvent).not.toHaveBeenCalled();
  });

  it("creates the event, reading the date as Buenos Aires time", async () => {
    signedInAs("user_1");
    vi.mocked(createEvent).mockResolvedValue({slug: "ciclo-eclipse"} as never);

    expect(await saveEvent(null, input)).toEqual({ok: true, slug: "ciclo-eclipse"});
    expect(createEvent).toHaveBeenCalledWith("user_1", {
      title: "Ciclo Eclipse",
      description: "Bandas en vivo",
      date: "2030-07-20T00:00:00.000Z",
      location: "Estados Unidos 523",
      hidden_location: false,
      price: 1500,
      categories: ["musica"],
      poster: null,
      canceled: false,
    });
  });

  it("updates an existing event", async () => {
    signedInAs("user_1");
    vi.mocked(updateEvent).mockResolvedValue({slug: "ciclo-eclipse"} as never);

    await saveEvent("doc_1", {...input, canceled: true, poster: "7" as never});

    expect(createEvent).not.toHaveBeenCalled();
    expect(updateEvent).toHaveBeenCalledWith(
      "user_1",
      "doc_1",
      expect.objectContaining({canceled: true, poster: 7}),
    );
  });

  it.each([
    ["free", {isFree: true, price: "1500"}, 0],
    ["not specified", {price: " "}, null],
  ])("sends the price of a %s event", async (_, overrides, price) => {
    signedInAs("user_1");
    vi.mocked(createEvent).mockResolvedValue({slug: "x"} as never);

    await saveEvent(null, {...input, ...overrides});

    expect(vi.mocked(createEvent).mock.calls[0][1].price).toBe(price);
  });

  it("sends no date when the form value isn't a real date", async () => {
    signedInAs("user_1");
    vi.mocked(createEvent).mockResolvedValue({slug: "x"} as never);

    await saveEvent(null, {...input, date: "2030-02-31T21:00"});

    expect(vi.mocked(createEvent).mock.calls[0][1].date).toBeNull();
  });

  it("returns Strapi's field errors", async () => {
    signedInAs("user_1");
    vi.mocked(createEvent).mockRejectedValue(
      new StrapiError(400, "Invalid event", {date: "Esa fecha ya pasó"}),
    );

    expect(await saveEvent(null, input)).toEqual({
      ok: false,
      message: "Revisá los campos marcados",
      fieldErrors: {date: "Esa fecha ya pasó"},
    });
  });

  it("explains when the user can't create or edit the event", async () => {
    signedInAs("user_1");
    vi.mocked(createEvent).mockRejectedValue(new StrapiError(403, "Forbidden"));
    vi.mocked(updateEvent).mockRejectedValue(new StrapiError(403, "Forbidden"));

    expect(await saveEvent(null, input)).toMatchObject({ok: false, message: /Organizo eventos/});
    expect(await saveEvent("doc_1", input)).toMatchObject({
      ok: false,
      message: "Solo quien organiza el evento puede editarlo",
    });
  });

  it("hides unexpected errors behind a generic message", async () => {
    signedInAs("user_1");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createEvent).mockRejectedValue(new Error("Strapi is down"));

    expect(await saveEvent(null, input)).toEqual({
      ok: false,
      message: "No pudimos guardar el evento. Probá de nuevo en un rato.",
    });
  });
});
