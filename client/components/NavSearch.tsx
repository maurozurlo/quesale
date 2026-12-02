"use client";

import Form from "next/form";
import {useSearchParams} from "next/navigation";

import Icon from "./Icon";

/** The navbar search box. Searches upcoming events on the home page (`/?q=`). */
export default function NavSearch() {
  const q = useSearchParams().get("q") ?? "";

  // Keyed so the box follows the URL (e.g. after "Borrar búsqueda").
  return <SearchForm key={q} defaultValue={q} />;
}

export function SearchForm({defaultValue = ""}: {defaultValue?: string}) {
  return (
    <Form action="/" className="nav-search-input" role="search">
      <input
        aria-label="Buscar eventos"
        className="search-input"
        defaultValue={defaultValue}
        maxLength={100}
        name="q"
        placeholder="Buscar eventos..."
        type="search"
      />
      <span className="nav-search-input-addon">
        <button aria-label="Buscar" type="submit">
          <Icon name="search" />
        </button>
      </span>
    </Form>
  );
}
