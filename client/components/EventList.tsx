import Link from "next/link";

import {type EventSummary, mediaUrl} from "@/lib/strapi";
import {formatDate} from "@/lib/date";

import Card from "./Card";
import "./EventList.scss";

type Props = {
  events: EventSummary[];
  orientation?: "vertical" | "horizontal";
};

export default function EventList({events, orientation = "vertical"}: Props) {
  if (!events.length) return <p className="my-2">No hay eventos todavía.</p>;

  if (orientation === "horizontal") {
    return (
      <div className="event-container">
        {events.map((event) => (
          <div key={event.id} className="event-card">
            <Card isSmall as="div" event={event} />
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
              </div>
              <div className="list-item-description is-flex is-justify-content-space-between">
                <div className="location">{event.location}</div>
                <div className="date">{event.date && formatDate(new Date(event.date))}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
