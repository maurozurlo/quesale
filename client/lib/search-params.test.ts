import {describe, expect, it} from "vitest";

import {EMPTY_SEARCH, homeHref, pageNumbers, readHomeSearch} from "./search-params";

describe("readHomeSearch", () => {
  it("reads every field", () => {
    expect(
      readHomeSearch({q: " teatro ", categoria: "Música", orden: "cerca", radio: "5", pagina: "3"}),
    ).toEqual({q: "teatro", categoria: "Música", orden: "cerca", radio: 5, pagina: 3});
  });

  it("only takes the distance caps on offer, and only on «Cerca tuyo»", () => {
    expect(readHomeSearch({orden: "cerca", radio: "10"}).radio).toBe(10);
    expect(readHomeSearch({orden: "cerca", radio: "7"}).radio).toBeNull();
    expect(readHomeSearch({orden: "cerca", radio: "-1"}).radio).toBeNull();
    expect(readHomeSearch({radio: "5"}).radio).toBeNull();
  });

  it("falls back to the defaults for missing or malformed values", () => {
    expect(readHomeSearch({})).toEqual(EMPTY_SEARCH);
    expect(readHomeSearch({orden: "precio", pagina: "abc"})).toEqual(EMPTY_SEARCH);
    expect(readHomeSearch({pagina: "-2"}).pagina).toBe(1);
    expect(readHomeSearch({pagina: "2.7"}).pagina).toBe(2);
  });

  it("takes the first of repeated params and caps the text", () => {
    const search = readHomeSearch({q: ["uno", "dos"], categoria: "x".repeat(300)});

    expect(search.q).toBe("uno");
    expect(search.categoria).toHaveLength(100);
  });
});

describe("homeHref", () => {
  const current = {q: "jazz", categoria: "Música", orden: "cerca", radio: null, pagina: 3} as const;

  it("keeps the rest of the search and goes back to the first page", () => {
    expect(homeHref(current, {categoria: "Teatro"})).toBe("/?q=jazz&categoria=Teatro&orden=cerca");
    expect(homeHref(current, {orden: "fecha"})).toBe("/?q=jazz&categoria=M%C3%BAsica");
  });

  it("changes the page", () => {
    expect(homeHref(current, {pagina: 4})).toBe(
      "/?q=jazz&categoria=M%C3%BAsica&orden=cerca&pagina=4",
    );
    expect(homeHref(current, {pagina: 1})).toBe("/?q=jazz&categoria=M%C3%BAsica&orden=cerca");
  });

  it("keeps the distance cap only on «Cerca tuyo»", () => {
    expect(homeHref(current, {radio: 3})).toBe(
      "/?q=jazz&categoria=M%C3%BAsica&orden=cerca&radio=3",
    );
    expect(homeHref({...current, radio: 3}, {pagina: 2})).toBe(
      "/?q=jazz&categoria=M%C3%BAsica&orden=cerca&radio=3&pagina=2",
    );
    expect(homeHref({...current, radio: 3}, {orden: "fecha"})).toBe(
      "/?q=jazz&categoria=M%C3%BAsica",
    );
  });

  it("drops empty values", () => {
    expect(homeHref(current, {q: "", categoria: "", orden: "fecha"})).toBe("/");
    expect(homeHref(EMPTY_SEARCH, {categoria: "Danza"})).toBe("/?categoria=Danza");
  });
});

describe("pageNumbers", () => {
  it("lists every page when there are few", () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it("keeps the ends and the pages around the current one", () => {
    expect(pageNumbers(1, 10)).toEqual([1, 2, null, 10]);
    expect(pageNumbers(6, 10)).toEqual([1, null, 5, 6, 7, null, 10]);
    expect(pageNumbers(10, 10)).toEqual([1, null, 9, 10]);
  });

  it("shows a single missing page instead of a gap", () => {
    expect(pageNumbers(4, 10)).toEqual([1, 2, 3, 4, 5, null, 10]);
  });
});
