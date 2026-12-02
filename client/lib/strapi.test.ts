import {afterEach, describe, expect, it, vi} from "vitest";

import {calledUrl, mockFetch} from "@/test/fetch";

import {
  STRAPI_URL,
  findUpcomingEvents,
  getEventBySlug,
  getEvents,
  getEventsForUser,
  getUpcomingEvents,
  getUserByUsername,
  mediaUrl,
} from "./strapi";

describe("STRAPI_URL", () => {
  it("comes from NEXT_PUBLIC_STRAPI_URL", () => {
    expect(STRAPI_URL).toBe("http://strapi.test");
  });
});

describe("mediaUrl", () => {
  const poster = {
    url: "/uploads/original.jpg",
    formats: {small: {url: "/uploads/small_original.jpg"}},
  };

  it("returns the requested size as an absolute URL", () => {
    expect(mediaUrl(poster, "small")).toBe("http://strapi.test/uploads/small_original.jpg");
  });

  it("falls back to the original when the size doesn't exist", () => {
    expect(mediaUrl(poster, "large")).toBe("http://strapi.test/uploads/original.jpg");
  });

  it("keeps absolute URLs (e.g. a cloud upload provider)", () => {
    expect(mediaUrl({url: "https://cdn.example.com/a.jpg"})).toBe("https://cdn.example.com/a.jpg");
  });

  it("returns null when there is no media", () => {
    expect(mediaUrl(null)).toBeNull();
    expect(mediaUrl(undefined)).toBeNull();
    expect(mediaUrl({formats: null})).toBeNull();
  });
});

describe("getEvents", () => {
  it("requests the card fields, uncached", async () => {
    const fetchMock = mockFetch({data: [{id: 1, title: "Ciclo Eclipse"}]});

    const events = await getEvents({limit: 8, sort: ["date:desc"]});

    expect(events).toEqual([{id: 1, title: "Ciclo Eclipse"}]);
    const url = calledUrl(fetchMock);

    expect(url.startsWith("http://strapi.test/api/events?")).toBe(true);
    expect(url).toContain("fields[0]=title");
    expect(url).toContain("populate[poster][fields][0]=url");
    expect(url).toContain("populate[categories][fields][0]=name");
    expect(url).toContain("sort[0]=date:desc");
    expect(url).toContain("pagination[pageSize]=8");
    expect(fetchMock.mock.calls[0][1]).toEqual({cache: "no-store"});
  });

  it("never asks for the private location fields (Strapi adds them itself)", async () => {
    const fetchMock = mockFetch({data: []});

    await getEvents();
    const url = calledUrl(fetchMock);

    expect(url).toContain("=area");
    expect(url).toContain("=hidden_location");
    expect(url).not.toMatch(/fields\[\d+\]=(location|latitude|longitude)/);
  });

  it("throws on an error response", async () => {
    mockFetch({error: {message: "boom"}}, 500);

    await expect(getEvents()).rejects.toThrow(/500/);
  });
});

describe("getUpcomingEvents", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks for events from today on (Buenos Aires) that weren't canceled, soonest first", async () => {
    vi.useFakeTimers({toFake: ["Date"]});
    // 01:30 UTC on 20 July is still 19 July in Buenos Aires.
    vi.setSystemTime(new Date("2023-07-20T01:30:00.000Z"));
    const fetchMock = mockFetch({data: []});

    await getUpcomingEvents();
    const url = calledUrl(fetchMock);

    expect(url).toContain("filters[date][$gte]=2023-07-19T03:00:00.000Z");
    expect(url).toContain("filters[$or][0][canceled][$null]=true");
    expect(url).toContain("filters[$or][1][canceled][$eq]=false");
    expect(url).toContain("sort[0]=date:asc");
    expect(url).toContain("pagination[pageSize]=100");
  });
});

describe("searching upcoming events", () => {
  it("matches the text in the title, description, barrio or category", async () => {
    const fetchMock = mockFetch({data: []});

    await getUpcomingEvents(100, {q: "  jazz "});
    const url = calledUrl(fetchMock);

    expect(url).toContain("filters[$and][0][$or][0][title][$containsi]=jazz");
    expect(url).toContain("filters[$and][0][$or][1][description][$containsi]=jazz");
    expect(url).toContain("filters[$and][0][$or][2][area][$containsi]=jazz");
    expect(url).toContain("filters[$and][0][$or][3][categories][name][$containsi]=jazz");
    // Still upcoming and not canceled.
    expect(url).toContain("filters[date][$gte]=");
    expect(url).toContain("filters[$or][0][canceled][$null]=true");
    // Never the private address.
    expect(url).not.toContain("[location]");
  });

  it("filters by category name", async () => {
    const fetchMock = mockFetch({data: []});

    await getUpcomingEvents(100, {q: "jazz", category: "Música"});
    const url = calledUrl(fetchMock);

    expect(url).toContain("filters[$and][1][categories][name][$eqi]=Música");
  });

  it("adds nothing for an empty search", async () => {
    const fetchMock = mockFetch({data: []});

    await getUpcomingEvents(100, {q: " ", category: ""});

    expect(calledUrl(fetchMock)).not.toContain("$and");
  });
});

describe("findUpcomingEvents", () => {
  it("asks for one page and returns Strapi's pagination", async () => {
    const events = [{id: 1, slug: "a"}];
    const fetchMock = mockFetch({
      data: events,
      meta: {pagination: {page: 2, pageSize: 24, pageCount: 3, total: 50}},
    });

    expect(await findUpcomingEvents({page: 2, pageSize: 24, category: "Teatro"})).toEqual({
      events,
      page: 2,
      pageCount: 3,
      total: 50,
    });
    const url = calledUrl(fetchMock);

    expect(url).toContain("pagination[page]=2");
    expect(url).toContain("pagination[pageSize]=24");
    expect(url).toContain("sort[0]=date:asc");
    expect(url).toContain("filters[$and][0][categories][name][$eqi]=Teatro");
  });

  it("copes with a response without pagination", async () => {
    mockFetch({data: []});

    expect(await findUpcomingEvents()).toEqual({events: [], page: 1, pageCount: 1, total: 0});
  });
});

describe("getEventBySlug", () => {
  it("filters by slug and populates the detail relations", async () => {
    const fetchMock = mockFetch({data: [{id: 5, slug: "el-circuito"}]});

    expect(await getEventBySlug("el-circuito")).toEqual({id: 5, slug: "el-circuito"});
    const url = calledUrl(fetchMock);

    expect(url).toContain("filters[slug][$eq]=el-circuito");
    expect(url).toContain("populate[organizer][fields][0]=username");
    expect(url).toContain("populate[participants][fields][0]=username");
  });

  it("returns null for an unknown slug", async () => {
    mockFetch({data: []});

    expect(await getEventBySlug("nope")).toBeNull();
  });
});

describe("getEventsForUser", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("matches events the user organizes or goes to", async () => {
    const fetchMock = mockFetch({data: []});

    await getEventsForUser("pepe", "upcoming");
    const url = calledUrl(fetchMock);

    expect(url).toContain("filters[$or][0][organizer][username][$eq]=pepe");
    expect(url).toContain("filters[$or][1][participants][username][$eq]=pepe");
  });

  it("lists upcoming events soonest first and past ones latest first", async () => {
    vi.useFakeTimers({toFake: ["Date"]});
    vi.setSystemTime(new Date("2023-07-20T15:00:00.000Z"));
    const fetchMock = mockFetch({data: []});

    await getEventsForUser("pepe", "upcoming");
    await getEventsForUser("pepe", "past", 5);

    expect(calledUrl(fetchMock, 0)).toContain("filters[date][$gte]=2023-07-20T03:00:00.000Z");
    expect(calledUrl(fetchMock, 0)).toContain("sort[0]=date:asc");
    expect(calledUrl(fetchMock, 1)).toContain("filters[date][$lt]=2023-07-20T03:00:00.000Z");
    expect(calledUrl(fetchMock, 1)).toContain("sort[0]=date:desc");
    expect(calledUrl(fetchMock, 1)).toContain("pagination[pageSize]=5");
  });
});

describe("getUserByUsername", () => {
  it("returns null when the user doesn't exist", async () => {
    mockFetch([]);

    expect(await getUserByUsername("nadie")).toBeNull();
  });

  it("keeps one entry per document, preferring the published one", async () => {
    mockFetch([
      {
        id: 2,
        username: "el_gato_bob",
        categories: [
          {id: 13, documentId: "arte", name: "Arte Plástico", publishedAt: null},
          {id: 1, documentId: "arte", name: "Arte Plástico", publishedAt: "2023-08-01"},
        ],
        links: [
          {id: 3, documentId: "ig", name: "instagram", url: "https://instagram.com/x"},
          {id: 4, documentId: "ig", name: "instagram", url: "https://instagram.com/x"},
        ],
      },
    ]);

    const user = await getUserByUsername("el_gato_bob");

    expect(user?.categories.map(({id}) => id)).toEqual([1]);
    expect(user?.links).toHaveLength(1);
  });
});
