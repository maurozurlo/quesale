import type {Coordinates} from "@/lib/geo";
import type {EventSummary} from "@/lib/strapi";

import Card from "./Card";
import "./ResponsiveGrid.scss";

type Props = {
  events: EventSummary[];
  /** The visitor's location, to show how far each event is. */
  from?: Coordinates | null;
  emptyMessage?: string;
};

export default function ResponsiveGrid({
  events,
  from,
  emptyMessage = "No hay eventos próximos por ahora.",
}: Props) {
  if (!events.length) return <p className="mt-4">{emptyMessage}</p>;

  return (
    <ul className="image-gallery mt-4">
      {events.map((event) => (
        <Card key={event.id} event={event} from={from} />
      ))}
    </ul>
  );
}
