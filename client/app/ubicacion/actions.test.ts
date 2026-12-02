import {cookies} from "next/headers";
import {beforeEach, describe, expect, it, vi} from "vitest";

import {LOCATION_COOKIE, parseUserLocation} from "@/lib/geo";
import {reversePlace, searchPlace} from "@/lib/strapi-server";

import {forgetLocation, locateByCoordinates, locateByQuery} from "./actions";

vi.mock("next/headers", () => ({cookies: vi.fn()}));
vi.mock("@/lib/strapi-server", () => ({reversePlace: vi.fn(), searchPlace: vi.fn()}));

const jar = {set: vi.fn(), delete: vi.fn()};

/** The location saved by the last `cookies().set` call. */
const savedLocation = () => {
  const [name, value, options] = jar.set.mock.lastCall ?? [];

  expect(name).toBe(LOCATION_COOKIE);
  expect(options).toMatchObject({httpOnly: true, sameSite: "lax", path: "/"});

  return parseUserLocation(value);
};

beforeEach(() => {
  jar.set.mockReset();
  jar.delete.mockReset();
  vi.mocked(cookies).mockResolvedValue(jar as never);
  vi.mocked(reversePlace).mockReset();
  vi.mocked(searchPlace).mockReset();
});

describe("locateByCoordinates", () => {
  it("rounds the coordinates before looking up the barrio, and saves them", async () => {
    vi.mocked(reversePlace).mockResolvedValue({area: "Palermo", label: "Palermo"});

    expect(await locateByCoordinates(-34.588912, -58.430687)).toEqual({ok: true, label: "Palermo"});
    expect(reversePlace).toHaveBeenCalledWith(-34.589, -58.431);
    expect(savedLocation()).toEqual({latitude: -34.589, longitude: -58.431, label: "Palermo"});
  });

  it("still saves the location when the barrio can't be named", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(reversePlace).mockRejectedValue(new Error("Strapi is down"));

    expect(await locateByCoordinates(-34.6, -58.4)).toEqual({ok: true, label: "tu ubicación"});
    expect(savedLocation()).toMatchObject({latitude: -34.6, longitude: -58.4});
  });

  it("rejects invalid coordinates", async () => {
    expect(await locateByCoordinates(Number.NaN, 0)).toEqual({
      ok: false,
      message: "Ubicación inválida",
    });
    expect(jar.set).not.toHaveBeenCalled();
  });
});

describe("locateByQuery", () => {
  it("saves the place found, with its barrio", async () => {
    vi.mocked(searchPlace).mockResolvedValue({
      latitude: -34.6037,
      longitude: -58.3816,
      area: "San Nicolás",
      label: "San Nicolás",
    });

    expect(await locateByQuery("  Corrientes 1000 ")).toEqual({
      ok: true,
      label: "Corrientes 1000 (San Nicolás)",
    });
    expect(searchPlace).toHaveBeenCalledWith("Corrientes 1000");
    expect(savedLocation()).toMatchObject({latitude: -34.604, longitude: -58.382});
  });

  it("doesn't repeat the barrio when that's what was typed", async () => {
    vi.mocked(searchPlace).mockResolvedValue({
      latitude: -34.589,
      longitude: -58.431,
      area: "Palermo",
      label: "Palermo",
    });

    expect(await locateByQuery("palermo")).toEqual({ok: true, label: "palermo"});
  });

  it("says when nothing matches", async () => {
    vi.mocked(searchPlace).mockResolvedValue(null);

    expect(await locateByQuery("Atlántida")).toMatchObject({ok: false, message: /No encontramos/});
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("asks for something to search", async () => {
    expect(await locateByQuery(" ")).toMatchObject({ok: false});
    expect(searchPlace).not.toHaveBeenCalled();
  });

  it("hides unexpected errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(searchPlace).mockRejectedValue(new Error("Strapi is down"));

    expect(await locateByQuery("Palermo")).toMatchObject({ok: false, message: /Probá de nuevo/});
  });
});

describe("forgetLocation", () => {
  it("deletes the cookie", async () => {
    await forgetLocation();

    expect(jar.delete).toHaveBeenCalledWith(LOCATION_COOKIE);
  });
});
