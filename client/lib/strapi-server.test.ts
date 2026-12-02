import {beforeEach, describe, expect, it, vi} from "vitest";

import {mockFetch} from "@/test/fetch";

import {
  StrapiError,
  createEvent,
  getLocationRequests,
  getOrganizerEvent,
  getViewerState,
  requestLocation,
  reversePlace,
  reviewLocationRequest,
  searchPlace,
  setAttendance,
  syncProfile,
  updateEvent,
  updateProfile,
  uploadFile,
  withdrawLocationRequest,
} from "./strapi-server";

const profile = {id: 1, documentId: "abc", username: "pepe"};

beforeEach(() => {
  vi.stubEnv("STRAPI_API_TOKEN", "test-token");
});

describe("syncProfile", () => {
  it("looks up an existing profile with the API token", async () => {
    const fetchMock = mockFetch({data: profile});

    expect(await syncProfile("user_1")).toEqual(profile);

    const [url, init] = fetchMock.mock.calls[0];

    expect(url).toBe("http://strapi.test/api/profile/sync");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-token");
    expect(JSON.parse(String(init?.body))).toEqual({clerkId: "user_1"});
  });

  it("asks Strapi to create the profile when given details", async () => {
    const fetchMock = mockFetch({data: profile});

    await syncProfile("user_1", {email: "a@b.com", username: null, name: "Ana"});

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      clerkId: "user_1",
      create: true,
      email: "a@b.com",
      username: null,
      name: "Ana",
    });
  });

  it("returns null when there is no profile", async () => {
    mockFetch({error: {status: 404, message: "Profile not found"}}, 404);

    expect(await syncProfile("user_1")).toBeNull();
  });

  it("explains how to fix a missing token", async () => {
    vi.stubEnv("STRAPI_API_TOKEN", "");
    mockFetch({data: profile});

    await expect(syncProfile("user_1")).rejects.toThrow(/token:client/);
  });
});

describe("updateProfile", () => {
  it("sends the clerkId and data", async () => {
    const fetchMock = mockFetch({data: profile});
    const data = {
      username: "pepe",
      fullname: "Pepe",
      age: 30,
      eventRole: "both" as const,
      gender: null,
      categories: ["arte"],
      links: [],
      avatar: null,
    };

    expect(await updateProfile("user_1", data)).toEqual(profile);
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PUT");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({clerkId: "user_1", data});
  });

  it("surfaces Strapi's per-field validation errors", async () => {
    mockFetch(
      {
        error: {
          status: 400,
          message: "Invalid profile",
          details: {errors: {username: "Ese nombre de usuario ya está en uso"}},
        },
      },
      400,
    );

    const error = await updateProfile("user_1", {} as never).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(StrapiError);
    expect(error).toMatchObject({
      status: 400,
      message: "Invalid profile",
      fieldErrors: {username: "Ese nombre de usuario ya está en uso"},
    });
  });
});

describe("uploadFile", () => {
  it("posts the file as `files` and returns its id and url", async () => {
    const fetchMock = mockFetch([{id: 42, url: "/uploads/a.png", name: "a.png"}]);
    const file = new File(["png"], "a.png", {type: "image/png"});

    expect(await uploadFile(file)).toEqual({id: 42, url: "/uploads/a.png"});

    const body = fetchMock.mock.calls[0][1]?.body as FormData;

    expect(fetchMock.mock.calls[0][0]).toBe("http://strapi.test/api/upload");
    expect((body.get("files") as File).name).toBe("a.png");
  });
});

describe("organizer events", () => {
  const event = {documentId: "doc_1", slug: "ciclo-eclipse"};
  const input = {
    title: "Ciclo Eclipse",
    description: "",
    date: "2030-07-20T00:00:00.000Z",
    location: "Estados Unidos 523",
    hidden_location: true,
    price: null,
    categories: ["musica"],
    poster: null,
  };

  it("gets one of the user's events with the token", async () => {
    const fetchMock = mockFetch({data: event});

    expect(await getOrganizerEvent("user_1", "doc_1")).toEqual(event);

    const [url, init] = fetchMock.mock.calls[0];

    expect(url).toBe("http://strapi.test/api/organizer/events/doc_1?clerkId=user_1");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-token");
  });

  it.each([403, 404])("returns null when Strapi answers %s", async (status) => {
    mockFetch({error: {status}}, status);

    expect(await getOrganizerEvent("user_1", "doc_1")).toBeNull();
  });

  it("creates and updates events", async () => {
    const fetchMock = mockFetch({data: event});

    await createEvent("user_1", input);
    await updateEvent("user_1", "doc_1", {...input, canceled: true});

    expect(fetchMock.mock.calls[0][0]).toBe("http://strapi.test/api/organizer/events");
    expect(fetchMock.mock.calls[0][1]?.method).toBe("POST");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      clerkId: "user_1",
      data: input,
    });
    expect(fetchMock.mock.calls[1][0]).toBe("http://strapi.test/api/organizer/events/doc_1");
    expect(fetchMock.mock.calls[1][1]?.method).toBe("PUT");
  });
});

describe("places", () => {
  const palermo = {latitude: -34.589, longitude: -58.431, area: "Palermo", label: "Palermo"};

  it("searches a barrio or address", async () => {
    const fetchMock = mockFetch({data: palermo});

    expect(await searchPlace("Plaza Serrano")).toEqual(palermo);
    expect(fetchMock.mock.calls[0][0]).toBe("http://strapi.test/api/geo/search?q=Plaza+Serrano");
  });

  it("names the barrio at a point", async () => {
    const fetchMock = mockFetch({data: {area: "Palermo", label: "Palermo"}});

    expect(await reversePlace(-34.589, -58.431)).toEqual({area: "Palermo", label: "Palermo"});
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://strapi.test/api/geo/reverse?lat=-34.589&lng=-58.431",
    );
  });

  it("returns null when nothing is found, and throws on other errors", async () => {
    mockFetch({error: {status: 404}}, 404);
    expect(await searchPlace("Atlántida")).toBeNull();
    expect(await reversePlace(0, 0)).toBeNull();

    mockFetch({error: {status: 500}}, 500);
    await expect(searchPlace("Palermo")).rejects.toThrow(StrapiError);
  });
});

describe("attendance", () => {
  const state = {going: true, isOrganizer: false};

  it("reads the viewer state for the Clerk user", async () => {
    const fetchMock = mockFetch({data: state});

    expect(await getViewerState("user_1", "ev 1")).toEqual(state);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://strapi.test/api/attendance/events/ev%201?clerkId=user_1",
    );
  });

  it("returns null for an unknown event or user", async () => {
    mockFetch({error: {status: 404, message: "Event not found"}}, 404);

    expect(await getViewerState("user_1", "ev1")).toBeNull();
  });

  it("saves the answer", async () => {
    const fetchMock = mockFetch({data: state});

    expect(await setAttendance("user_1", "ev1", true)).toEqual(state);

    const [url, init] = fetchMock.mock.calls[0];

    expect(url).toBe("http://strapi.test/api/attendance/events/ev1");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({clerkId: "user_1", going: true});
  });

  it("sends whether to show the name, when chosen", async () => {
    const fetchMock = mockFetch({data: state});

    await setAttendance("user_1", "ev1", true, true);

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      clerkId: "user_1",
      going: true,
      announce: true,
    });
  });

  it("keeps Strapi's reason when attendance is closed", async () => {
    mockFetch(
      {
        error: {
          status: 400,
          message: "Attendance is closed",
          details: {errors: {event: "Este evento ya pasó"}},
        },
      },
      400,
    );

    await expect(setAttendance("user_1", "ev1", true)).rejects.toMatchObject({
      status: 400,
      fieldErrors: {event: "Este evento ya pasó"},
    });
  });
});

describe("location requests", () => {
  it("asks for the address", async () => {
    const fetchMock = mockFetch({data: {going: false}});

    await requestLocation("user_1", "ev1");

    const [url, init] = fetchMock.mock.calls[0];

    expect(url).toBe("http://strapi.test/api/attendance/events/ev1/location-request");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({clerkId: "user_1"});
  });

  it("withdraws with the clerkId in the query", async () => {
    const fetchMock = mockFetch({data: {going: false}});

    await withdrawLocationRequest("user_1", "ev1");

    const [url, init] = fetchMock.mock.calls[0];

    expect(url).toBe(
      "http://strapi.test/api/attendance/events/ev1/location-request?clerkId=user_1",
    );
    expect(init?.method).toBe("DELETE");
  });

  it("lists the requests for the organizer", async () => {
    const requests = [{documentId: "r1", status: "pending", createdAt: "x", requester: null}];
    const fetchMock = mockFetch({data: requests});

    expect(await getLocationRequests("user_1", "ev1")).toEqual(requests);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://strapi.test/api/organizer/events/ev1/location-requests?clerkId=user_1",
    );
  });

  it("sends the organizer's answer", async () => {
    const fetchMock = mockFetch({data: {documentId: "r1", status: "approved"}});

    await reviewLocationRequest("user_1", "r1", "approved");

    const [url, init] = fetchMock.mock.calls[0];

    expect(url).toBe("http://strapi.test/api/organizer/location-requests/r1");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({clerkId: "user_1", status: "approved"});
  });
});
