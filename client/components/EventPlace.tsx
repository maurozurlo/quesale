import type {EventSummary} from "@/lib/strapi";

import {type Coordinates, distanceTo, formatDistance} from "@/lib/geo";

type Props = {
  event: Pick<EventSummary, "location" | "area" | "hidden_location" | "latitude" | "longitude">;
  /** The visitor's location, to show how far the event is. */
  from?: Coordinates | null;
  className?: string;
};

/** Where an event is, as visitors may see it: the address, or just the barrio. */
export function placeLabel({location, area, hidden_location}: Props["event"]): string | null {
  if (hidden_location) return area ? `${area} (dirección a confirmar)` : "Dirección a confirmar";

  return location ?? area;
}

/** "Estados Unidos 523 · a 2,4 km" */
export default function EventPlace({event, from, className = "location"}: Props) {
  const label = placeLabel(event);
  const km = distanceTo(from ?? null, event);

  if (!label && km === null) return null;

  return (
    <div className={className}>
      {label}
      {km !== null && (
        <span className="distance">
          {label && " · "}
          {formatDistance(km, Boolean(event.hidden_location))}
        </span>
      )}
    </div>
  );
}
