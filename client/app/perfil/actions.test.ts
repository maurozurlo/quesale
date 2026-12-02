import {auth} from "@clerk/nextjs/server";
import {beforeEach, describe, expect, it, vi} from "vitest";

import {StrapiError, updateProfile} from "@/lib/strapi-server";

import {saveProfile} from "./actions";

vi.mock("@clerk/nextjs/server", () => ({auth: vi.fn()}));
vi.mock("@/lib/strapi-server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/strapi-server")>()),
  updateProfile: vi.fn(),
}));

const signedInAs = (userId: string | null) =>
  vi.mocked(auth).mockResolvedValue({userId} as Awaited<ReturnType<typeof auth>>);

const input = {
  username: "pepe",
  fullname: "Pepe",
  age: "30",
  eventRole: "organizer" as const,
  gender: "",
  categories: ["arte"],
  links: [{name: "web", url: "https://example.com"}],
  avatar: null,
};

beforeEach(() => {
  vi.mocked(updateProfile).mockReset();
});

describe("saveProfile", () => {
  it("requires a signed-in user", async () => {
    signedInAs(null);

    expect(await saveProfile(input)).toEqual({
      ok: false,
      message: "Tenés que ingresar para guardar tu perfil",
    });
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("saves the signed-in user's profile with normalized input", async () => {
    signedInAs("user_1");
    vi.mocked(updateProfile).mockResolvedValue({username: "pepe"} as never);

    expect(await saveProfile({...input, avatar: "7" as never})).toEqual({
      ok: true,
      username: "pepe",
    });
    expect(updateProfile).toHaveBeenCalledWith("user_1", {
      username: "pepe",
      fullname: "Pepe",
      age: 30,
      eventRole: "organizer",
      gender: null,
      categories: ["arte"],
      links: [{name: "web", url: "https://example.com"}],
      avatar: 7,
    });
  });

  it("drops an unknown event role, so Strapi reports it as missing", async () => {
    signedInAs("user_1");
    vi.mocked(updateProfile).mockResolvedValue({username: "pepe"} as never);

    await saveProfile({...input, eventRole: "admin" as never});

    expect(vi.mocked(updateProfile).mock.calls[0][1].eventRole).toBeNull();
  });

  it("returns Strapi's field errors", async () => {
    signedInAs("user_1");
    vi.mocked(updateProfile).mockRejectedValue(
      new StrapiError(400, "Invalid profile", {username: "Ese nombre de usuario ya está en uso"}),
    );

    expect(await saveProfile(input)).toEqual({
      ok: false,
      message: "Revisá los campos marcados",
      fieldErrors: {username: "Ese nombre de usuario ya está en uso"},
    });
  });

  it("hides unexpected errors behind a generic message", async () => {
    signedInAs("user_1");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(updateProfile).mockRejectedValue(new Error("Strapi is down"));

    const result = await saveProfile(input);

    expect(result).toEqual({
      ok: false,
      message: "No pudimos guardar tu perfil. Probá de nuevo en un rato.",
    });
    expect(console.error).toHaveBeenCalled();
  });
});
