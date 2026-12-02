import qs from "qs";

import {startOfTodayInBuenosAires} from "./date";

/** Base URL of the Strapi server (../server). Used server-side for data and in the browser for media. */
export const STRAPI_URL = (process.env.NEXT_PUBLIC_STRAPI_URL ?? "http://127.0.0.1:5000").replace(
  /\/$/,
  "",
);

// ---------------------------------------------------------------------------
// Types (Strapi 5 REST: flat objects, no `attributes` wrapper)
// ---------------------------------------------------------------------------

type MediaFormat = {url: string};
type MediaSize = "thumbnail" | "small" | "medium" | "large";

export type Media = {
  url?: string;
  formats?: Partial<Record<MediaSize, MediaFormat>> | null;
} | null;

type Entry = {id: number; documentId?: string; publishedAt?: string | null};

export type Category = Entry & {name: string};
export type Link = Entry & {name: string; url: string};
export type UserSummary = Entry & {username: string};

/** What a user said they do: "Voy a eventos", "Organizo eventos" or "¡Las dos cosas!". */
export type EventRole = "attendee" | "organizer" | "both";

export const canOrganize = (role: EventRole | null | undefined) =>
  role === "organizer" || role === "both";

/** A request for a hidden-address event's address, as the organizer answered it. */
export type LocationRequestStatus = "pending" | "approved" | "rejected";

export type EventSummary = Entry & {
  documentId: string;
  title: string;
  slug: string;
  date: string | null;
  /** The address. Null when the organizer keeps it private (`hidden_location`). */
  location: string | null;
  /** The barrio, from OpenStreetMap. Public even when the address is hidden. */
  area: string | null;
  /** Rounded to about 1 km when the address is hidden. Null when not on the map. */
  latitude: number | null;
  longitude: number | null;
  hidden_location: boolean | null;
  canceled: boolean | null;
  poster: Media;
  categories: Category[];
};

export type EventDetail = EventSummary & {
  description: string | null;
  price: number | null;
  organizer: UserSummary | null;
  /** The people who said publicly that they're going (the organizer may be among them). */
  participants: UserSummary[];
  /**
   * Everyone going, counted once: the organizer, `participants`, and people who didn't
   * announce it (Strapi never says who they are). Added by Strapi's public-attendance middleware.
   */
  goingCount?: number;
};

export type UserProfile = Entry & {
  username: string;
  fullname: string | null;
  age: number | null;
  eventRole: EventRole | null;
  gender: (Entry & {name: string}) | null;
  categories: Category[];
  avatar: Media;
  links: Link[];
};

// ---------------------------------------------------------------------------
// Fetch helpers
// ---------------------------------------------------------------------------

async function strapiGet<T>(path: string, query?: object): Promise<T> {
  const search = query ? `?${qs.stringify(query, {encodeValuesOnly: true})}` : "";
  // Rendered on every request: new events show up without a rebuild,
  // and `next build` doesn't need Strapi to be running.
  const res = await fetch(`${STRAPI_URL}${path}${search}`, {cache: "no-store"});

  if (!res.ok) {
    throw new Error(`Strapi request failed: ${res.status} ${res.statusText} (${path})`);
  }

  return res.json() as Promise<T>;
}

type Collection<T> = {data: T[]};

type Paginated<T> = Collection<T> & {
  meta?: {pagination?: {page: number; pageSize: number; pageCount: number; total: number}};
};

/**
 * `/api/users` (users-permissions) returns both the draft and the published row of
 * draft-and-publish relations (categories, links…). Keep one entry per document,
 * preferring the published one so ids (used for category colours) stay stable.
 */
function uniqueDocuments<T extends Entry>(items: T[] | null | undefined): T[] {
  const byDocument = new Map<string, T>();

  for (const item of items ?? []) {
    const key = item.documentId ?? String(item.id);
    const current = byDocument.get(key);

    if (!current || (!current.publishedAt && item.publishedAt)) byDocument.set(key, item);
  }

  return [...byDocument.values()];
}

const MEDIA_FIELDS = {fields: ["url", "formats"]};

// `location`, `latitude` and `longitude` are private in Strapi: they can't be requested
// (or filtered on), and Strapi's public-location middleware adds them to every event.
const EVENT_CARD_QUERY = {
  fields: ["title", "slug", "date", "area", "hidden_location", "canceled"],
  populate: {
    poster: MEDIA_FIELDS,
    categories: {fields: ["name"]},
  },
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export async function getEvents(
  options: {limit?: number; sort?: string[]; filters?: object} = {},
): Promise<EventSummary[]> {
  const {data} = await strapiGet<Collection<EventSummary>>("/api/events", {
    ...EVENT_CARD_QUERY,
    filters: options.filters,
    sort: options.sort,
    pagination: options.limit ? {pageSize: options.limit} : undefined,
  });

  return data;
}

/** What visitors can narrow the event list down with. */
export type EventSearch = {
  /** Free text: title, description, barrio or category name. */
  q?: string | null;
  /** A category name, matched case-insensitively. */
  category?: string | null;
};

/**
 * Events from today on (Buenos Aires time) that weren't canceled, matching the search.
 * The address is private, so search can't match (and reveal) hidden addresses.
 */
export function upcomingEventFilters({q, category}: EventSearch = {}) {
  const text = q?.trim();
  const categoryName = category?.trim();
  const search: object[] = [];

  if (text) {
    search.push({
      $or: [
        {title: {$containsi: text}},
        {description: {$containsi: text}},
        {area: {$containsi: text}},
        {categories: {name: {$containsi: text}}},
      ],
    });
  }
  if (categoryName) search.push({categories: {name: {$eqi: categoryName}}});

  return {
    date: {$gte: startOfTodayInBuenosAires()},
    $or: [{canceled: {$null: true}}, {canceled: {$eq: false}}],
    ...(search.length ? {$and: search} : {}),
  };
}

/** Upcoming events, soonest first (see `upcomingEventFilters`). */
export async function getUpcomingEvents(
  limit = 100,
  search: EventSearch = {},
): Promise<EventSummary[]> {
  return getEvents({limit, sort: ["date:asc"], filters: upcomingEventFilters(search)});
}

export type EventPage = {events: EventSummary[]; page: number; pageCount: number; total: number};

/** One page of upcoming events, soonest first. */
export async function findUpcomingEvents({
  page = 1,
  pageSize = 24,
  ...search
}: EventSearch & {page?: number; pageSize?: number} = {}): Promise<EventPage> {
  const {data, meta} = await strapiGet<Paginated<EventSummary>>("/api/events", {
    ...EVENT_CARD_QUERY,
    filters: upcomingEventFilters(search),
    sort: ["date:asc"],
    pagination: {page, pageSize},
  });
  const pagination = meta?.pagination;

  return {
    events: data,
    page: pagination?.page ?? page,
    pageCount: Math.max(1, pagination?.pageCount ?? 1),
    total: pagination?.total ?? data.length,
  };
}

export async function getEventBySlug(slug: string): Promise<EventDetail | null> {
  const {data} = await strapiGet<Collection<EventDetail>>("/api/events", {
    filters: {slug: {$eq: slug}},
    populate: {
      poster: MEDIA_FIELDS,
      categories: {fields: ["name"]},
      organizer: {fields: ["username"]},
      participants: {fields: ["username"]},
    },
  });

  return data[0] ?? null;
}

/**
 * Events a user organizes or goes to (canceled ones included): upcoming ones soonest
 * first, or past ones latest first.
 */
export async function getEventsForUser(
  username: string,
  when: "upcoming" | "past",
  limit = 10,
): Promise<EventSummary[]> {
  const today = startOfTodayInBuenosAires();

  return getEvents({
    limit,
    sort: [when === "upcoming" ? "date:asc" : "date:desc"],
    filters: {
      date: when === "upcoming" ? {$gte: today} : {$lt: today},
      $or: [{organizer: {username: {$eq: username}}}, {participants: {username: {$eq: username}}}],
    },
  });
}

export async function getUserByUsername(username: string): Promise<UserProfile | null> {
  const users = await strapiGet<UserProfile[]>("/api/users", {
    filters: {username: {$eq: username}},
    populate: {
      gender: {fields: ["name"]},
      categories: {fields: ["name", "publishedAt"]},
      avatar: MEDIA_FIELDS,
      links: {fields: ["name", "url", "publishedAt"]},
    },
  });
  const user = users[0];

  if (!user) return null;

  return {
    ...user,
    categories: uniqueDocuments(user.categories),
    links: uniqueDocuments(user.links),
  };
}

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------

/**
 * Absolute URL for a Strapi media entry at the requested size, falling back to
 * the original file. Returns null when there is no media at all.
 */
export function mediaUrl(media: Media | undefined, size: MediaSize = "small"): string | null {
  const url = media?.formats?.[size]?.url ?? media?.url;

  if (!url) return null;

  return /^https?:\/\//.test(url) ? url : `${STRAPI_URL}${url}`;
}

// ---------------------------------------------------------------------------
// Options for the profile form
// ---------------------------------------------------------------------------

export type Option = {documentId: string; name: string};

export async function getGenders(): Promise<Option[]> {
  const {data} = await strapiGet<Collection<Option>>("/api/genders", {
    fields: ["name"],
    sort: ["id:asc"],
    pagination: {pageSize: 100},
  });

  return data;
}

/** Categories by name. `id` picks the pill colour (constants/user.ts). */
export async function getCategories(): Promise<(Option & {id: number})[]> {
  const {data} = await strapiGet<Collection<Option & {id: number}>>("/api/categories", {
    fields: ["name"],
    sort: ["name:asc"],
    pagination: {pageSize: 100},
  });

  return data;
}
