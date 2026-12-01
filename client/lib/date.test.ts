import {afterAll, beforeAll, describe, expect, it} from "vitest";

import {formatDate, formatLongDate, getDay, getMonth} from "./date";

// Run in a zone far from Buenos Aires to prove the output doesn't depend on the server's.
const originalTz = process.env.TZ;

beforeAll(() => {
  process.env.TZ = "Asia/Tokyo";
});
afterAll(() => {
  process.env.TZ = originalTz;
});

// 2023-07-20 00:00 UTC is Wednesday 19 July, 21:00 in Buenos Aires (UTC-3).
const eclipse = new Date("2023-07-20T00:00:00.000Z");

describe("formatDate", () => {
  it("formats in Buenos Aires time", () => {
    expect(formatDate(eclipse)).toBe("MIÉ · JUL 19 · 9:00 PM");
  });

  it("shows noon as 12 PM and midnight as 12 AM", () => {
    expect(formatDate(new Date("2023-08-02T15:00:00.000Z"))).toBe("MIÉ · AGO 2 · 12:00 PM");
    expect(formatDate(new Date("2023-08-02T03:00:00.000Z"))).toBe("MIÉ · AGO 2 · 12:00 AM");
  });

  it("pads minutes", () => {
    expect(formatDate(new Date("2023-08-02T10:05:00.000Z"))).toBe("MIÉ · AGO 2 · 7:05 AM");
  });
});

describe("calendar parts", () => {
  it("uses the Buenos Aires day and month", () => {
    expect(getMonth(eclipse)).toBe("JUL");
    expect(getDay(eclipse)).toBe(19);
  });
});

describe("formatLongDate", () => {
  it("is in Spanish and in Buenos Aires time", () => {
    const formatted = formatLongDate(eclipse);

    expect(formatted).toContain("miércoles");
    expect(formatted).toContain("19 de julio");
    expect(formatted).toMatch(/09:00/);
  });
});
