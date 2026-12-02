"use client";

import Form from "next/form";
import {usePathname, useSearchParams} from "next/navigation";
import {Suspense, use, useRef, useState} from "react";

import type {Option} from "@/lib/strapi";

import {EMPTY_SEARCH, type HomeSearch, readHomeSearch} from "@/lib/search-params";

import CategoryFilter from "./CategoryFilter";
import Icon from "./Icon";

type Categories = (Option & {id: number})[];

type Props = {
  /** Loaded by the server without blocking the navbar; only the dropdown waits for it. */
  categories: Promise<Categories>;
};

/**
 * The navbar search box. Searches upcoming events on the home page (`/?q=`); while it has
 * focus, a dropdown offers the categories to search in.
 */
export default function NavSearch({categories}: Props) {
  const params = useSearchParams();
  const search = usePathname() === "/" ? readHomeSearch(Object.fromEntries(params)) : EMPTY_SEARCH;

  // Keyed so the box follows the URL (e.g. after "Borrar búsqueda").
  return <SearchForm key={search.q} categories={categories} search={search} />;
}

export function SearchForm({categories, search = EMPTY_SEARCH}: Props & {search?: HomeSearch}) {
  const [text, setText] = useState(search.q);
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const open = () => setIsOpen(true);
  const close = () => setIsOpen(false);

  return (
    <Form
      action="/"
      className="nav-search-input"
      role="search"
      onBlur={(event) => {
        // Moving between the box, the button and the pills keeps the dropdown open.
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !isOpen) return;

        // Close instead of clearing the box, and don't strand focus on a vanishing pill.
        event.preventDefault();
        inputRef.current?.focus();
        close();
      }}
      onSubmit={close}
    >
      <input
        ref={inputRef}
        aria-label="Buscar eventos"
        className="search-input"
        defaultValue={search.q}
        maxLength={100}
        name="q"
        placeholder="Buscar eventos..."
        type="search"
        onChange={(event) => {
          setText(event.target.value);
          open();
        }}
        onClick={open}
        onFocus={open}
      />
      <span className="nav-search-input-addon">
        <button aria-label="Buscar" type="submit">
          <Icon name="search" />
        </button>
      </span>

      {isOpen && (
        <Suspense fallback={null}>
          <CategoryDropdown
            categories={categories}
            search={{...search, q: text.trim()}}
            onPick={() => {
              close();
              inputRef.current?.blur();
            }}
          />
        </Suspense>
      )}
    </Form>
  );
}

/** The home page's category pills, searching for what's typed in the box so far. */
function CategoryDropdown({
  categories,
  search,
  onPick,
}: {
  categories: Promise<Categories>;
  search: HomeSearch;
  onPick: () => void;
}) {
  const list = use(categories);

  if (!list.length) return null;

  return (
    <div
      className="nav-search-dropdown"
      onClick={(event) => {
        if ((event.target as Element).closest("a")) onPick();
      }}
      // Keep focus in the box, so clicking a pill doesn't close the dropdown first.
      onMouseDown={(event) => event.preventDefault()}
    >
      <p aria-hidden="true" className="nav-search-dropdown-title">
        Buscar por categoría
      </p>
      <CategoryFilter categories={list} label="Buscar por categoría" search={search} />
    </div>
  );
}
