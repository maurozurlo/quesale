import type {Category} from "@/lib/strapi";

import {CategoryColors} from "@/constants/user";
import {EMPTY_SEARCH, homeHref} from "@/lib/search-params";

import Pill from "./Pill";
import "./PillContainer.scss";

type Props = {
  categories: Category[] | null | undefined;
  /** Link each pill to the upcoming events in that category. */
  linked?: boolean;
};

export default function PillContainer({categories, linked = false}: Props) {
  return (
    <div className="pill-container">
      {categories?.map((category) => (
        <Pill
          key={category.id}
          color={CategoryColors[category.id]}
          href={linked ? homeHref(EMPTY_SEARCH, {categoria: category.name}) : undefined}
          label={category.name}
        />
      ))}
    </div>
  );
}
