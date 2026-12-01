import Link from "next/link";
import classNames from "classnames";

import {type EventSummary, mediaUrl} from "@/lib/strapi";
import {formatDate} from "@/lib/date";

import PillContainer from "./PillContainer";
import "./Card.scss";

type Props = {
  event: EventSummary;
  isSmall?: boolean;
  /** Render as <li> inside the home grid, or as a plain <div> elsewhere. */
  as?: "li" | "div";
};

export default function Card({event, isSmall = false, as: Tag = "li"}: Props) {
  const {poster, title, location, date, categories, slug} = event;
  const coverImage = mediaUrl(poster, "small");

  return (
    <Tag className={classNames("card", {isSmall})}>
      {coverImage && <img alt={title} src={coverImage} />}

      {date && <div className="date">{formatDate(new Date(date))}</div>}
      <h3>
        <Link href={`/eventos/${slug}`}>{title}</Link>
      </h3>
      {location && <div className="location">{location}</div>}
      <PillContainer categories={categories} />
    </Tag>
  );
}
