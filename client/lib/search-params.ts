/** The distance caps offered on "Cerca tuyo", in km. */
export const RADIUS_OPTIONS = [1, 3, 5, 10] as const;

export type Radius = (typeof RADIUS_OPTIONS)[number];

/**
 * The home page's search, as it lives in the URL:
 * `/?q=…&categoria=…&orden=cerca&radio=5&pagina=2`.
 */
export type HomeSearch = {
  q: string;
  categoria: string;
  orden: "fecha" | "cerca";
  /** On "Cerca tuyo", only events this many km away or closer. Null: any distance. */
  radio: Radius | null;
  pagina: number;
};

type Params = Record<string, string | string[] | undefined>;

const MAX_TEXT = 100;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

/** Read the search from Next's `searchParams`, ignoring anything malformed. */
export function readHomeSearch(params: Params): HomeSearch {
  const page = Math.floor(Number(first(params.pagina)));
  const orden = first(params.orden) === "cerca" ? "cerca" : "fecha";
  const radio = RADIUS_OPTIONS.find((km) => String(km) === first(params.radio)) ?? null;

  return {
    q: first(params.q).trim().slice(0, MAX_TEXT),
    categoria: first(params.categoria).trim().slice(0, MAX_TEXT),
    orden,
    radio: orden === "cerca" ? radio : null,
    pagina: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

/**
 * A link to the home page with part of the search changed. Changing anything but the page
 * goes back to the first page.
 */
export function homeHref(current: HomeSearch, changes: Partial<HomeSearch>): string {
  const next = {...current, ...changes};

  if (changes.pagina === undefined) next.pagina = 1;

  const params = new URLSearchParams();

  if (next.q) params.set("q", next.q);
  if (next.categoria) params.set("categoria", next.categoria);
  if (next.orden === "cerca") params.set("orden", "cerca");
  if (next.orden === "cerca" && next.radio) params.set("radio", String(next.radio));
  if (next.pagina > 1) params.set("pagina", String(next.pagina));

  const query = params.toString();

  return query ? `/?${query}` : "/";
}

/** The home page with no search at all. */
export const EMPTY_SEARCH: HomeSearch = {
  q: "",
  categoria: "",
  orden: "fecha",
  radio: null,
  pagina: 1,
};

/**
 * The page links to show: the first and last pages, and the ones around the current page.
 * `null` is a gap ("…"); a gap of a single page shows that page instead.
 */
export function pageNumbers(page: number, pageCount: number): (number | null)[] {
  const wanted = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b);
  const result: (number | null)[] = [];

  for (const n of wanted) {
    const previous = result.at(-1);

    if (typeof previous === "number" && n - previous === 2) result.push(n - 1);
    else if (typeof previous === "number" && n - previous > 2) result.push(null);
    result.push(n);
  }

  return result;
}
