import {beforeEach, describe, expect, it, vi} from "vitest";

import {mockFetch} from "@/test/fetch";

import {StrapiError, syncProfile, updateProfile, uploadFile} from "./strapi-server";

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
