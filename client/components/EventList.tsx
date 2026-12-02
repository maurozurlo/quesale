import Link from "next/link";

import type {Coordinates} from "@/lib/geo";

import {type EventSummary, mediaUrl} from "@/lib/strapi";
import {formatDate} from "@/lib/date";

import Card from "./Card";
import EventPlace from "./EventPlace";
import "./EventList.scss";

type Props = {
  events: EventSummary[];
  orientation?: "vertical" | "horizontal";
  /** The visitor's location, to show how far each event is. */
  from?: Coordinates | null;
  emptyMessage?: string;
};

export default function EventList({
  events,
  orientation = "vertical",
  from,
  emptyMessage = "No hay eventos todavía.",
}: Props) {
  if (!events.length) return <p className="my-2">{emptyMessage}</p>;

  if (orientation === "horizontal") {
    return (
      <div className="event-container">
        {events.map((event) => (
          <div key={event.id} className="event-card">
            <Card isSmall as="div" event={event} from={from} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="list">
      {events.map((event) => {
        const thumbnail = mediaUrl(event.poster, "thumbnail");

        return (
          <div key={event.id} className="list-item">
            {thumbnail && (
              <div className="list-item-image">
                <figure className="image is-64x64">
                  <img alt={event.title} className="is-rounded" src={thumbnail} />
                </figure>
              </div>
            )}
            <div className="list-item-content">
              <div className="list-item-title">
                <Link href={`/eventos/${event.slug}`}>{event.title}</Link>
                {event.canceled && <span className="tag is-danger is-light ml-2">Suspendido</span>}
              </div>
              <div className="list-item-description is-flex is-justify-content-space-between">
                <EventPlace event={event} from={from} />
                <div className="date">{event.date && formatDate(new Date(event.date))}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
