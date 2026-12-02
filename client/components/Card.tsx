import Link from "next/link";
import classNames from "classnames";

import type {Coordinates} from "@/lib/geo";

import {type EventSummary, mediaUrl} from "@/lib/strapi";
import {formatDate} from "@/lib/date";

import EventPlace from "./EventPlace";
import PillContainer from "./PillContainer";
import "./Card.scss";

type Props = {
  event: EventSummary;
  isSmall?: boolean;
  /** Render as <li> inside the home grid, or as a plain <div> elsewhere. */
  as?: "li" | "div";
  /** The visitor's location, to show how far the event is. */
  from?: Coordinates | null;
};

export default function Card({event, isSmall = false, as: Tag = "li", from}: Props) {
  const {poster, title, date, categories, slug, canceled} = event;
  const coverImage = mediaUrl(poster, "small");

  return (
    <Tag className={classNames("card", {isSmall})}>
      {coverImage && (
        // A fixed-size frame, so the card doesn't change size when the image arrives.

        <Link href={`/eventos/${slug}`}>
          <div className="poster-frame">
            <img alt={title} src={coverImage} />
          </div>
        </Link>
      )}

      {date && <div className="date">{formatDate(new Date(date))}</div>}
      {canceled && <span className="tag is-danger is-light mb-1">Suspendido</span>}
      <h3>
        <Link href={`/eventos/${slug}`}>{title}</Link>
      </h3>
      <EventPlace event={event} from={from} />
      <PillContainer linked categories={categories} />
    </Tag>
  );
}
