import type {EventSummary} from "@/lib/strapi";

import Card from "./Card";
import "./ResponsiveGrid.scss";

export default function ResponsiveGrid({events}: {events: EventSummary[]}) {
  if (!events.length) return <p className="mt-4">Todavía no hay eventos.</p>;

  return (
    <ul className="image-gallery mt-4">
      {events.map((event) => (
        <Card key={event.id} event={event} />
      ))}
    </ul>
  );
}
