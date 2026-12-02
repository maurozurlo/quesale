import Link from "next/link";
import classNames from "classnames";
import {Suspense} from "react";

import "@/styles/home.scss";

import type {UserLocation} from "@/lib/geo";

import CategoryFilter from "@/components/CategoryFilter";
import HomeSkeleton from "@/components/HomeSkeleton";
import LocationPicker from "@/components/LocationPicker";
import Pagination from "@/components/Pagination";
import ResponsiveGrid from "@/components/ResponsiveGrid";
import {sortByDistance} from "@/lib/geo";
import {getUserLocation} from "@/lib/location";
import {type HomeSearch, homeHref, readHomeSearch} from "@/lib/search-params";
import {type EventPage, findUpcomingEvents, getCategories, getUpcomingEvents} from "@/lib/strapi";

type Props = {searchParams: Promise<Record<string, string | string[] | undefined>>};

const PAGE_SIZE = 24;
/**
 * "Cerca tuyo" sorts in memory (Strapi can't sort by distance, and coordinates are
 * private), so it shows the nearest among this many upcoming events.
 */
const NEARBY_POOL = 100;

const TABS = [
  {key: "fecha", label: "Próximos"},
  {key: "cerca", label: "Cerca tuyo"},
] as const;

/**
 * The toolbar only needs the URL and the location cookie, so it renders right away. The
 * categories and events come from Strapi, so they stream in behind a skeleton.
 */
export default async function HomePage({searchParams}: Props) {
  const [params, location] = await Promise.all([searchParams, getUserLocation()]);
  const search = readHomeSearch(params);

  return (
    <>
      <div className="home-toolbar">
        <div className="tabs is-toggle is-small mb-0">
          <ul>
            {TABS.map((tab) => (
              <li key={tab.key} className={classNames({"is-active": search.orden === tab.key})}>
                <Link href={homeHref(search, {orden: tab.key})}>{tab.label}</Link>
              </li>
            ))}
          </ul>
        </div>
        <LocationPicker location={location} />
      </div>

      {search.orden === "cerca" && !location && (
        <p className="mt-4 has-text-grey">
          Contanos por dónde andás y te mostramos primero lo que sale cerca.
        </p>
      )}

      {/* Keyed by the search, so changing tab, category, search or page shows the skeleton. */}
      <Suspense
        key={JSON.stringify(search)}
        fallback={<HomeSkeleton withSummary={Boolean(search.q)} />}
      >
        <HomeResults location={location} search={search} />
      </Suspense>
    </>
  );
}

/** The category filter, the search summary and one page of events. */
async function HomeResults({
  search,
  location,
}: {
  search: HomeSearch;
  location: UserLocation | null;
}) {
  const [categories, {events, page, pageCount, total}] = await Promise.all([
    getCategories(),
    loadEvents(search, location),
  ]);
  const isFiltered = Boolean(search.q || search.categoria);

  return (
    <>
      <CategoryFilter categories={categories} search={search} />

      {search.q && (
        <p className="search-summary">
          {total === 0 ? "Ningún evento próximo" : `${total} ${total === 1 ? "evento" : "eventos"}`}{" "}
          para <strong>«{search.q}»</strong>
          {search.categoria && ` en ${search.categoria}`}.{" "}
          <Link href={homeHref(search, {q: ""})}>Borrar búsqueda</Link>
        </p>
      )}

      <ResponsiveGrid
        emptyMessage={
          isFiltered
            ? "No hay eventos próximos que coincidan."
            : "No hay eventos próximos por ahora."
        }
        events={events}
        from={location}
      />

      <Pagination page={page} pageCount={pageCount} search={search} />
    </>
  );
}

/** One page of events: by date from Strapi, or by distance from the nearest pool. */
async function loadEvents(search: HomeSearch, location: UserLocation | null): Promise<EventPage> {
  const filters = {q: search.q, category: search.categoria};

  if (search.orden !== "cerca" || !location) {
    return findUpcomingEvents({...filters, page: search.pagina, pageSize: PAGE_SIZE});
  }

  const nearest = sortByDistance(await getUpcomingEvents(NEARBY_POOL, filters), location);
  const pageCount = Math.max(1, Math.ceil(nearest.length / PAGE_SIZE));
  const page = Math.min(search.pagina, pageCount);

  return {
    events: nearest.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    page,
    pageCount,
    total: nearest.length,
  };
}
