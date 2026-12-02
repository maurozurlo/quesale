import Link from "next/link";
import classNames from "classnames";

import {type HomeSearch, homeHref, pageNumbers} from "@/lib/search-params";

type Props = {
  search: HomeSearch;
  page: number;
  pageCount: number;
};

/** Bulma pagination for the home page. Nothing when everything fits on one page. */
export default function Pagination({search, page, pageCount}: Props) {
  if (pageCount <= 1) return null;

  const link = (pagina: number) => homeHref(search, {pagina});

  return (
    <nav aria-label="Páginas" className="pagination is-centered is-small mt-5">
      {page > 1 ? (
        <Link className="pagination-previous" href={link(page - 1)}>
          Anterior
        </Link>
      ) : (
        <span aria-disabled="true" className="pagination-previous is-disabled">
          Anterior
        </span>
      )}
      {page < pageCount ? (
        <Link className="pagination-next" href={link(page + 1)}>
          Siguiente
        </Link>
      ) : (
        <span aria-disabled="true" className="pagination-next is-disabled">
          Siguiente
        </span>
      )}
      <ul className="pagination-list">
        {pageNumbers(page, pageCount).map((n, index) =>
          n === null ? (
            <li key={`gap-${index}`}>
              <span className="pagination-ellipsis">&hellip;</span>
            </li>
          ) : (
            <li key={n}>
              <Link
                aria-current={n === page ? "page" : undefined}
                aria-label={`Página ${n}`}
                className={classNames("pagination-link", {"is-current": n === page})}
                href={link(n)}
              >
                {n}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
