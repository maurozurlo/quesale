import type {Option} from "@/lib/strapi";

import {CategoryColors} from "@/constants/user";
import {type HomeSearch, homeHref} from "@/lib/search-params";

import Pill from "./Pill";
import "./PillContainer.scss";

type Props = {
  categories: (Option & {id: number})[];
  search: HomeSearch;
};

/** "Todas" plus one pill per category. Clicking the active category clears it. */
export default function CategoryFilter({categories, search}: Props) {
  const active = search.categoria.toLocaleLowerCase("es");

  return (
    <nav aria-label="Categorías" className="pill-container category-filter">
      <Pill href={homeHref(search, {categoria: ""})} isActive={!active} label="Todas" />
      {categories.map(({id, documentId, name}) => {
        const isActive = active === name.toLocaleLowerCase("es");

        return (
          <Pill
            key={documentId}
            color={CategoryColors[id]}
            href={homeHref(search, {categoria: isActive ? "" : name})}
            isActive={isActive}
            label={name}
          />
        );
      })}
    </nav>
  );
}
