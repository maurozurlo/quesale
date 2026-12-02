import Link from "next/link";
import classNames from "classnames";

import "@/styles/home.scss";

import LocationPicker from "@/components/LocationPicker";
import ResponsiveGrid from "@/components/ResponsiveGrid";
import {sortByDistance} from "@/lib/geo";
import {getUserLocation} from "@/lib/location";
import {getUpcomingEvents} from "@/lib/strapi";

type Props = {searchParams: Promise<{orden?: string}>};

const TABS = [
  {key: "fecha", label: "Próximos", href: "/"},
  {key: "cerca", label: "Cerca tuyo", href: "/?orden=cerca"},
] as const;

export default async function HomePage({searchParams}: Props) {
  const [{orden}, location, events] = await Promise.all([
    searchParams,
    getUserLocation(),
    getUpcomingEvents(),
  ]);
  const active = orden === "cerca" ? "cerca" : "fecha";
  const sorted = active === "cerca" && location ? sortByDistance(events, location) : events;

  return (
    <>
      <div className="home-toolbar">
        <div className="tabs is-toggle is-small mb-0">
          <ul>
            {TABS.map((tab) => (
              <li key={tab.key} className={classNames({"is-active": active === tab.key})}>
                <Link href={tab.href}>{tab.label}</Link>
              </li>
            ))}
          </ul>
        </div>
        <LocationPicker location={location} />
      </div>

      {active === "cerca" && !location && (
        <p className="mt-4 has-text-grey">
          Contanos por dónde andás y te mostramos primero lo que sale cerca.
        </p>
      )}

      <ResponsiveGrid events={sorted} from={location} />
    </>
  );
}
