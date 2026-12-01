import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";

import "@/styles/event.scss";

import Icon from "@/components/Icon";
import PillContainer from "@/components/PillContainer";
import {formatLongDate, getDay, getMonth} from "@/lib/date";
import {parseMarkdown} from "@/lib/markdown";
import {getEventBySlug, mediaUrl} from "@/lib/strapi";

type Props = {params: Promise<{slug: string}>};

const priceFormat = new Intl.NumberFormat("es-AR", {style: "currency", currency: "ARS"});

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const event = await getEventBySlug((await params).slug);

  return {title: event ? `${event.title} · Que sale?` : "Que sale?"};
}

export default async function EventPage({params}: Props) {
  const event = await getEventBySlug((await params).slug);

  if (!event) notFound();

  const {poster, title, location, date, categories, description, price, organizer, participants} =
    event;
  const eventDate = date ? new Date(date) : null;
  const coverImage = mediaUrl(poster, "small");

  return (
    <div className="container">
      <div className="columns">
        <div className="floating-card column card">
          {coverImage && (
            <div className="event-poster">
              <img
                alt={title}
                className="center-block is-hidden-mobile"
                src={coverImage}
                title={title}
                width="100%"
              />
            </div>
          )}
          <div className="details">
            {eventDate && (
              <div className="event-calendar">
                <p className="month">{getMonth(eventDate)}</p>
                <p className="day">{getDay(eventDate)}</p>
              </div>
            )}

            <div className="event-details px-4">
              {eventDate && <p className="date">{formatLongDate(eventDate)}</p>}

              <ul className="detail-list">
                {price !== null && (
                  <li>
                    <Icon name="ticket" />
                    <span className="has-text-weight-medium">Entrada</span>
                    {priceFormat.format(price)}
                  </li>
                )}

                {location && (
                  <li>
                    <Icon name="map" />
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {location}
                    </a>
                  </li>
                )}

                {organizer && (
                  <li>
                    <Icon name="person" />
                    <span className="has-text-weight-medium">Organizado por</span>
                    <Link href={`/usuarios/${organizer.username}`}>{organizer.username}</Link>
                  </li>
                )}
              </ul>
            </div>
          </div>
          <div className="my-2">
            <h6 className="title is-6 mb-2">Categorias</h6>
            <PillContainer categories={categories} />
          </div>

          <div className="mt-4 mb-2">
            <h6 className="title is-6 mb-2">Participantes</h6>
            <div className="content">
              <ul>
                {participants?.map((participant) => (
                  <li key={participant.id}>
                    <Link href={`/usuarios/${participant.username}`}>{participant.username}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className="column card ml-4">
          <h1 className="is-size-4 has-text-weight-semibold">{title}</h1>
          <div className="content" dangerouslySetInnerHTML={{__html: parseMarkdown(description)}} />
        </div>
      </div>
    </div>
  );
}
