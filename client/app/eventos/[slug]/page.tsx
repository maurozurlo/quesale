import type {Metadata} from "next";
import {auth} from "@clerk/nextjs/server";
import Link from "next/link";
import {notFound} from "next/navigation";

import "@/styles/event.scss";

import AttendButton from "@/components/AttendButton";
import {placeLabel} from "@/components/EventPlace";
import LocationRequest from "@/components/LocationRequest";
import LocationRequestList, {type RequestItem} from "@/components/LocationRequestList";
import Icon from "@/components/Icon";
import PillContainer from "@/components/PillContainer";
import {formatLongDate, getDay, getMonth, hasStarted} from "@/lib/date";
import {distanceTo, formatDistance} from "@/lib/geo";
import {getUserLocation} from "@/lib/location";
import {parseMarkdown} from "@/lib/markdown";
import {getCurrentProfile} from "@/lib/profile";
import {getEventBySlug, mediaUrl} from "@/lib/strapi";
import {type ViewerState, getLocationRequests, getViewerState} from "@/lib/strapi-server";

type Props = {params: Promise<{slug: string}>};

const priceFormat = new Intl.NumberFormat("es-AR", {style: "currency", currency: "ARS"});

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const event = await getEventBySlug((await params).slug);

  return {title: event ? `${event.title} · Que sale?` : "Que sale?"};
}

export default async function EventPage({params}: Props) {
  const event = await getEventBySlug((await params).slug);

  if (!event) notFound();

  const {userId} = await auth();
  const [viewer, userLocation, viewerState] = await Promise.all([
    getCurrentProfile(),
    getUserLocation(),
    userId ? loadViewerState(userId, event.documentId) : null,
  ]);
  // The organizer and approved requesters get the exact address of hidden-location events.
  const visible = viewerState?.location
    ? {...event, ...viewerState.location, hidden_location: false}
    : event;
  const {location} = visible;
  const {
    poster,
    title,
    slug,
    hidden_location: isHidden,
    canceled,
    date,
    categories,
    description,
    price,
    organizer,
    participants,
  } = event;
  const eventDate = date ? new Date(date) : null;
  const coverImage = mediaUrl(poster, "small");
  const place = placeLabel(visible);
  const km = distanceTo(userLocation, visible);
  const isOrganizer = Boolean(viewer && organizer && viewer.documentId === organizer.documentId);
  const isOver = hasStarted(date);
  const isOpen = !canceled && !isOver;
  // Signed in but the state couldn't load: show nothing rather than a button that may lie.
  const stateLoaded = !userId || viewerState !== null;
  const canAttend = !isOrganizer && isOpen && stateLoaded;
  const requests =
    isOrganizer && isHidden && userId ? await loadLocationRequests(userId, event.documentId) : null;
  const pendingRequests = requests?.filter(({status}) => status === "pending").length ?? 0;

  return (
    <div className="container">
      {canceled && (
        <div className="notification is-danger is-light">
          <strong>Este evento se suspendió.</strong>
        </div>
      )}

      {isOrganizer && (
        <div className="notification is-light organizer-bar">
          <span>
            Organizás este evento.
            {pendingRequests > 0 && (
              <>
                {" "}
                <strong>
                  {pendingRequests === 1
                    ? "1 persona espera"
                    : `${pendingRequests} personas esperan`}
                </strong>{" "}
                que le compartas la dirección.
              </>
            )}
            {location && visible.latitude === null && (
              <>
                {" "}
                <strong>Ojo:</strong> no pudimos ubicar la dirección en el mapa, así que no aparece
                en «Cerca tuyo». Probá con calle, número y barrio.
              </>
            )}
          </span>
          <Link className="primary-button" href={`/eventos/${slug}/editar`}>
            Editar evento
          </Link>
        </div>
      )}

      {requests && <LocationRequestList requests={requests} />}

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
                {price !== null && price !== undefined && (
                  <li>
                    <Icon name="ticket" />
                    <span className="has-text-weight-medium">Entrada</span>
                    {Number(price) === 0 ? "Gratis" : priceFormat.format(price)}
                  </li>
                )}

                {place && (
                  <li>
                    <Icon name="map" />
                    <span>
                      {location && !visible.hidden_location ? (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {location}
                        </a>
                      ) : (
                        place
                      )}
                      {isHidden && location && <span className="has-text-grey"> (privada)</span>}
                      {km !== null && (
                        <span className="distance">
                          {" "}
                          · {formatDistance(km, Boolean(visible.hidden_location))}
                        </span>
                      )}
                    </span>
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

              {isHidden && !isOrganizer && stateLoaded && (
                <LocationRequest
                  documentId={event.documentId}
                  isOpen={isOpen}
                  organizer={organizer?.username ?? null}
                  status={userId ? (viewerState?.locationRequest?.status ?? null) : undefined}
                />
              )}
            </div>
          </div>
          <div className="my-2">
            <h6 className="title is-6 mb-2">Categorias</h6>
            <PillContainer linked categories={categories} />
          </div>

          <div className="mt-4 mb-2">
            <h6 className="title is-6 mb-2">
              {isOver ? "Fueron" : "Van"}
              {participants.length > 0 && ` (${participants.length})`}
            </h6>
            {canAttend && (
              <AttendButton documentId={event.documentId} going={viewerState?.going ?? null} />
            )}
            {participants.length > 0 ? (
              <div className="content">
                <ul>
                  {participants.map((participant) => (
                    <li key={participant.id}>
                      <Link href={`/usuarios/${participant.username}`}>{participant.username}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="has-text-grey">
                {isOver ? "Nadie se anotó." : "Todavía nadie dijo que va."}
              </p>
            )}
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

/** The signed-in user's attendance. Strapi trouble shouldn't take the event page down. */
async function loadViewerState(clerkId: string, documentId: string): Promise<ViewerState | null> {
  try {
    return await getViewerState(clerkId, documentId);
  } catch (error) {
    console.error("Could not load the attendance state", error);

    return null;
  }
}

/** Who asked for the address, for the organizer. Null when Strapi couldn't answer. */
async function loadLocationRequests(
  clerkId: string,
  documentId: string,
): Promise<RequestItem[] | null> {
  try {
    const requests = await getLocationRequests(clerkId, documentId);

    return requests.map(({documentId, status, requester}) => ({
      documentId,
      status,
      username: requester?.username ?? null,
      avatarUrl: mediaUrl(requester?.avatar ?? null, "thumbnail"),
    }));
  } catch (error) {
    console.error("Could not load the location requests", error);

    return null;
  }
}
