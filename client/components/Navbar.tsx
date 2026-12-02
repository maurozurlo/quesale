import Link from "next/link";
import {Suspense} from "react";

import {getCategories} from "@/lib/strapi";

import NavRightMenu from "./NavRightMenu";
import NavSearch, {SearchForm} from "./NavSearch";
import "./Navbar.scss";

export default function Navbar() {
  // Not awaited: only the search dropdown waits for it. If Strapi is down, the dropdown
  // just doesn't show, instead of breaking every page.
  const categories = getCategories().catch(() => []);

  return (
    <header className="nav-header">
      <Link href="/">
        <img alt="Que sale?" className="logo" src="/logo.svg" />
      </Link>

      {/* useSearchParams needs a Suspense boundary; the empty box shows meanwhile. */}
      <Suspense fallback={<SearchForm categories={categories} />}>
        <NavSearch categories={categories} />
      </Suspense>

      <div className="nav-right-menu">
        <NavRightMenu />
      </div>
    </header>
  );
}
