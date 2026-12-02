import Link from "next/link";

import EventList from "@/components/EventList";
import LocationPicker from "@/components/LocationPicker";
import {sortByDistance} from "@/lib/geo";
import {getUserLocation} from "@/lib/location";
import {getUpcomingEvents} from "@/lib/strapi";

const SHOWN = 8;

export default async function WelcomePage() {
  const [location, upcoming] = await Promise.all([getUserLocation(), getUpcomingEvents()]);
  const events = (location ? sortByDistance(upcoming, location) : upcoming).slice(0, SHOWN);

  return (
    <div className="container is-primary-background">
      <h1 className="is-size-2 has-text-weight-semibold">Bienvenidx!</h1>
      <p className="my-2">
        Nos pone re contentos que te sumes a disfrutar de la música, el teatro y un montón de
        experiencias culturales únicas.
        <br /> En Que Sale?, vas a encontrar una banda de eventos piolas que están por hacerse en la
        zona, con artistas del under, hardcore gay antifascista.
      </p>

      <div>
        <h4 className="is-size-4 has-text-weight-semibold">
          {location ? "Eventos cerca tuyo" : "Próximos eventos"}
        </h4>
        <div className="my-3">
          <LocationPicker location={location} />
        </div>
        <EventList events={events} from={location} orientation="horizontal" />
      </div>

      <div className="container has-text-centered my-4">
        <Link className="button is-primary is-medium" href={location ? "/?orden=cerca" : "/"}>
          Ver todos los eventos
        </Link>
      </div>
    </div>
  );
}
