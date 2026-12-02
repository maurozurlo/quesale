import {afterAll, beforeAll, describe, expect, it} from "vitest";

import {
  formatDate,
  formatLongDate,
  fromDateTimeLocal,
  getDay,
  getMonth,
  hasStarted,
  startOfTodayInBuenosAires,
  toDateTimeLocal,
} from "./date";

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

describe("datetime-local values", () => {
  it("reads the form value as Buenos Aires time", () => {
    expect(fromDateTimeLocal("2023-07-19T21:00")).toBe("2023-07-20T00:00:00.000Z");
    expect(fromDateTimeLocal("2023-07-19T21:00:00")).toBe("2023-07-20T00:00:00.000Z");
  });

  it("writes the form value in Buenos Aires time", () => {
    expect(toDateTimeLocal("2023-07-20T00:00:00.000Z")).toBe("2023-07-19T21:00");
    expect(toDateTimeLocal(null)).toBe("");
    expect(toDateTimeLocal("not a date")).toBe("");
  });

  it("round-trips", () => {
    expect(toDateTimeLocal(fromDateTimeLocal("2026-12-31T23:45"))).toBe("2026-12-31T23:45");
  });

  it.each(["", "mañana", "2026-02-31T20:00", "2026-13-01T20:00", "2026-12-05"])(
    "rejects %j",
    (value) => {
      expect(fromDateTimeLocal(value)).toBeNull();
    },
  );
});

describe("startOfTodayInBuenosAires", () => {
  it("is midnight in Buenos Aires, not in UTC or the server's zone", () => {
    // 01:30 UTC on the 20th is still the 19th (22:30) in Buenos Aires.
    expect(startOfTodayInBuenosAires(new Date("2023-07-20T01:30:00.000Z"))).toBe(
      "2023-07-19T03:00:00.000Z",
    );
  });
});

describe("hasStarted", () => {
  const now = new Date("2030-07-20T00:00:00.000Z");

  it("compares the event's start with now", () => {
    expect(hasStarted("2030-07-19T23:59:00.000Z", now)).toBe(true);
    expect(hasStarted("2030-07-20T00:01:00.000Z", now)).toBe(false);
  });

  it("treats a missing or invalid date as not started", () => {
    expect(hasStarted(null, now)).toBe(false);
    expect(hasStarted("not a date", now)).toBe(false);
  });
});
