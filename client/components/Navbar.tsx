import Link from "next/link";
import {Suspense} from "react";

import NavRightMenu from "./NavRightMenu";
import NavSearch, {SearchForm} from "./NavSearch";
import "./Navbar.scss";

export default function Navbar() {
  return (
    <header className="nav-header">
      <Link href="/">
        <img alt="Que sale?" className="logo" src="/logo.svg" />
      </Link>

      {/* useSearchParams needs a Suspense boundary; the empty box shows meanwhile. */}
      <Suspense fallback={<SearchForm />}>
        <NavSearch />
      </Suspense>

      <div className="nav-right-menu">
        <NavRightMenu />
      </div>
    </header>
  );
}
