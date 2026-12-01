import {vi} from "vitest";

/** Replace global fetch with a mock that answers every call with `body` and `status`. */
export function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, {status}));

  vi.stubGlobal("fetch", fetchMock);

  return fetchMock;
}

/** The URL of the nth fetch call, with its query string decoded for readable assertions. */
export function calledUrl(fetchMock: ReturnType<typeof mockFetch>, call = 0) {
  return decodeURIComponent(String(fetchMock.mock.calls[call][0]));
}
