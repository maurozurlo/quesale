import Link from "next/link";
import classNames from "classnames";

import {type HomeSearch, RADIUS_OPTIONS, homeHref} from "@/lib/search-params";

const OPTIONS = [
  ...RADIUS_OPTIONS.map((km) => ({radio: km, label: `${km} km`})),
  {radio: null, label: "Sin límite"},
];

/**
 * "Hasta 1 km · 3 km · 5 km · 10 km · Sin límite", on "Cerca tuyo". Straight-line distance;
 * hidden addresses are rounded to about 1 km, so for those the cap is a ballpark.
 */
export default function DistanceFilter({search}: {search: HomeSearch}) {
  return (
    <nav aria-label="Distancia máxima" className="distance-filter">
      <span aria-hidden="true">Hasta</span>
      <div className="tabs is-toggle is-small mb-0">
        <ul>
          {OPTIONS.map(({radio, label}) => {
            const isActive = search.radio === radio;

            return (
              <li key={label} className={classNames({"is-active": isActive})}>
                <Link aria-current={isActive ? "true" : undefined} href={homeHref(search, {radio})}>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
