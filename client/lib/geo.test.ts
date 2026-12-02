import {describe, expect, it} from "vitest";

import {
  distanceKm,
  distanceTo,
  formatDistance,
  isValidCoordinates,
  parseUserLocation,
  roundCoordinates,
  serializeUserLocation,
  sortByDistance,
  withinKm,
} from "./geo";

const OBELISCO = {latitude: -34.6037, longitude: -58.3816};
const PALERMO = {latitude: -34.5889, longitude: -58.4306};
const SAN_TELMO = {latitude: -34.617, longitude: -58.3726};

describe("distanceKm", () => {
  it("measures straight-line distance", () => {
    // Obelisco → Plaza Serrano is about 4.8 km as the crow flies.
    expect(distanceKm(OBELISCO, PALERMO)).toBeCloseTo(4.8, 1);
    expect(distanceKm(OBELISCO, OBELISCO)).toBe(0);
  });

  it("is symmetric", () => {
    expect(distanceKm(PALERMO, SAN_TELMO)).toBeCloseTo(distanceKm(SAN_TELMO, PALERMO), 10);
  });
});

describe("formatDistance", () => {
  it.each([
    [0.04, "a 100 m"],
    [0.34, "a 300 m"],
    [2.44, "a 2,4 km"],
    [9.96, "a 10 km"],
    [15.4, "a 15 km"],
  ])("%s km → %s", (km, expected) => {
    expect(formatDistance(km)).toBe(expected);
  });

  it("marks rough distances", () => {
    expect(formatDistance(2.44, true)).toBe("a ~2,4 km");
  });
});

describe("distanceTo / sortByDistance", () => {
  const events = [
    {name: "sin mapa", latitude: null, longitude: null},
    {name: "palermo", ...PALERMO},
    {name: "san telmo", ...SAN_TELMO},
    {name: "otro sin mapa"},
  ];

  it("returns null without coordinates on either side", () => {
    expect(distanceTo(null, PALERMO)).toBeNull();
    expect(distanceTo(OBELISCO, events[0])).toBeNull();
  });

  it("puts the closest first and the ones without coordinates last", () => {
    expect(sortByDistance(events, SAN_TELMO).map(({name}) => name)).toEqual([
      "san telmo",
      "palermo",
      "sin mapa",
      "otro sin mapa",
    ]);
  });
});

describe("saved location", () => {
  it("rounds to about 100 m before saving", () => {
    expect(roundCoordinates({latitude: -34.588912, longitude: -58.430687})).toEqual({
      latitude: -34.589,
      longitude: -58.431,
    });
    expect(
      JSON.parse(
        serializeUserLocation({latitude: -34.588912, longitude: -58.430687, label: "Palermo"}),
      ),
    ).toEqual({latitude: -34.589, longitude: -58.431, label: "Palermo"});
  });

  it("reads back what was saved", () => {
    const saved = serializeUserLocation({...PALERMO, label: "Palermo"});

    expect(parseUserLocation(saved)).toEqual({
      latitude: -34.589,
      longitude: -58.431,
      label: "Palermo",
    });
  });

  it.each([
    ["missing", undefined],
    ["not JSON", "palermo"],
    ["no label", JSON.stringify(PALERMO)],
    ["out of range", JSON.stringify({latitude: 200, longitude: 0, label: "x"})],
    ["strings", JSON.stringify({latitude: "-34", longitude: "-58", label: "x"})],
  ])("ignores a %s cookie", (_, value) => {
    expect(parseUserLocation(value)).toBeNull();
  });

  it("validates coordinates", () => {
    expect(isValidCoordinates(PALERMO)).toBe(true);
    expect(isValidCoordinates({latitude: Number.NaN, longitude: 0})).toBe(false);
    expect(isValidCoordinates(null)).toBe(false);
  });
});

describe("withinKm", () => {
  const events = [
    {name: "palermo", ...PALERMO}, // ≈ 4.8 km from the Obelisco
    {name: "san telmo", ...SAN_TELMO}, // ≈ 1.5 km
    {name: "sin mapa", latitude: null, longitude: null},
  ];

  it("keeps what's within the distance, in order", () => {
    expect(withinKm(events, OBELISCO, 5).map((e) => e.name)).toEqual(["palermo", "san telmo"]);
    expect(withinKm(events, OBELISCO, 3).map((e) => e.name)).toEqual(["san telmo"]);
    expect(withinKm(events, OBELISCO, 1)).toEqual([]);
  });

  it("leaves out things without coordinates", () => {
    expect(withinKm(events, OBELISCO, 10_000).map((e) => e.name)).not.toContain("sin mapa");
  });
});
