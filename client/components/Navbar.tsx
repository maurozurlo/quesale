import Link from "next/link";

import Icon from "./Icon";
import NavRightMenu from "./NavRightMenu";
import "./Navbar.scss";

export default function Navbar() {
  return (
    <header className="nav-header">
      <Link href="/">
        <img alt="Que sale?" className="logo" src="/logo.svg" />
      </Link>

      {/* Search isn't wired up yet (it wasn't in the Astro site either). */}
      <div className="nav-search-input">
        <input className="search-input" placeholder="Buscar eventos..." type="text" />
        <span className="nav-search-input-addon">
          <button aria-label="Buscar" type="button">
            <Icon name="search" />
          </button>
        </span>
      </div>

      <div className="nav-right-menu">
        <NavRightMenu />
      </div>
    </header>
  );
}
