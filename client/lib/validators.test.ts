import {describe, expect, it} from "vitest";

import {
  email,
  empty,
  numberHigherThan,
  oneOptionSelected,
  url,
  username,
  validate,
} from "./validators";

describe("empty", () => {
  it.each(["", "   ", null, undefined])("rejects %j", (value) => {
    expect(empty(value)).toBe("El campo no puede estar vacio");
  });

  it.each(["a", 0, "0"])("accepts %j", (value) => {
    expect(empty(value)).toBeNull();
  });
});

describe("url", () => {
  it.each(["example.com", "https://instagram.com/elmiauro", "http://sub.domain.org/path?q=1"])(
    "accepts %s",
    (value) => {
      expect(url(value)).toBeNull();
    },
  );

  it.each(["", "not a url", "localhost", 42])("rejects %j", (value) => {
    expect(url(value)).not.toBeNull();
  });
});

describe("email", () => {
  it("accepts a normal address", () => {
    expect(email("quesale@example.com")).toBeNull();
  });

  it.each(["", "nope", "a@b"])("rejects %j", (value) => {
    expect(email(value)).not.toBeNull();
  });
});

describe("username", () => {
  it.each(["abc", "juan_perez_9", "A".repeat(35)])("accepts %s", (value) => {
    expect(username(value)).toBeNull();
  });

  it.each(["ab", "A".repeat(36), "juan perez", "juan-perez", "josé", ""])("rejects %j", (value) => {
    expect(username(value)).not.toBeNull();
  });
});

describe("numberHigherThan", () => {
  const atLeast18 = numberHigherThan(18);

  it("accepts the minimum and above", () => {
    expect(atLeast18("18")).toBeNull();
    expect(atLeast18(40)).toBeNull();
  });

  it("rejects lower numbers and empty input", () => {
    expect(atLeast18("17")).not.toBeNull();
    expect(atLeast18("")).not.toBeNull();
  });
});

describe("oneOptionSelected", () => {
  it("needs a non-empty array", () => {
    expect(oneOptionSelected(["x"])).toBeNull();
    expect(oneOptionSelected([])).not.toBeNull();
    expect(oneOptionSelected("x")).not.toBeNull();
  });
});

describe("validate", () => {
  it("collects every failing rule, in order", () => {
    expect(validate("", [empty, url])).toEqual([
      "El campo no puede estar vacio",
      "El valor no parece ser una url valida",
    ]);
  });

  it("returns an empty list when everything passes", () => {
    expect(validate("example.com", [empty, url])).toEqual([]);
  });
});
