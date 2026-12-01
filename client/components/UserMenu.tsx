"use client";

import Link from "next/link";
import {useState} from "react";
import classNames from "classnames";

import {DEFAULT_AVATAR} from "@/constants/user";

export type MenuUser = {username: string; avatarUrl?: string | null};

/** Avatar dropdown for a logged-in user. Not rendered until real auth exists. */
export default function UserMenu({user}: {user: MenuUser}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={classNames("dropdown is-right", {"is-active": isOpen})}>
      <div className="dropdown-trigger">
        <button
          aria-expanded={isOpen}
          aria-haspopup="true"
          className="button is-ghost px-0"
          type="button"
          onClick={() => setIsOpen((open) => !open)}
        >
          <figure className="image is-32x32">
            <img
              alt={user.username}
              className="is-rounded"
              src={user.avatarUrl ?? DEFAULT_AVATAR}
            />
          </figure>
        </button>
      </div>
      <div className="dropdown-menu" role="menu">
        <div className="dropdown-content">
          <Link className="dropdown-item" href={`/usuarios/${user.username}`}>
            Perfil
          </Link>
          <hr className="dropdown-divider" />
          {/* TODO: wire to real logout once auth exists */}
          <a className="dropdown-item" href="#">
            Cerrar Sesion
          </a>
        </div>
      </div>
    </div>
  );
}
