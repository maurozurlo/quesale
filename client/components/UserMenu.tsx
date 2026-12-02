"use client";

import Link from "next/link";
import {useEffect, useRef, useState} from "react";
import {useClerk} from "@clerk/nextjs";
import classNames from "classnames";

import {DEFAULT_AVATAR} from "@/constants/user";

export type MenuUser = {
  username: string | null;
  avatarUrl?: string | null;
  /** Said they organize events: show "Crear evento". */
  canOrganize?: boolean;
};

/** Avatar dropdown for the signed-in user. */
export default function UserMenu({user}: {user: MenuUser}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const {openUserProfile, signOut} = useClerk();

  // Close when clicking outside the menu.
  useEffect(() => {
    if (!isOpen) return;

    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setIsOpen(false);
    };

    document.addEventListener("click", onClick);

    return () => document.removeEventListener("click", onClick);
  }, [isOpen]);

  const close = () => setIsOpen(false);

  return (
    <div ref={menuRef} className={classNames("dropdown is-right", {"is-active": isOpen})}>
      <div className="dropdown-trigger">
        <button
          aria-expanded={isOpen}
          aria-haspopup="true"
          aria-label="Menú de usuario"
          className="button is-ghost px-0"
          type="button"
          onClick={() => setIsOpen((open) => !open)}
        >
          <figure className="image is-32x32">
            <img
              alt={user.username ?? ""}
              className="is-rounded"
              src={user.avatarUrl ?? DEFAULT_AVATAR}
            />
          </figure>
        </button>
      </div>
      <div className="dropdown-menu" role="menu">
        <div className="dropdown-content">
          {user.canOrganize && (
            <>
              <Link
                className="dropdown-item has-text-weight-semibold"
                href="/eventos/nuevo"
                onClick={close}
              >
                Crear evento
              </Link>
              <hr className="dropdown-divider" />
            </>
          )}
          {user.username && (
            <Link className="dropdown-item" href={`/usuarios/${user.username}`} onClick={close}>
              Ver mi perfil
            </Link>
          )}
          <Link className="dropdown-item" href="/perfil" onClick={close}>
            Editar perfil
          </Link>
          <button
            className="dropdown-item button is-white is-fullwidth is-justify-content-flex-start"
            type="button"
            onClick={() => {
              close();
              openUserProfile();
            }}
          >
            Cuenta y seguridad
          </button>
          <hr className="dropdown-divider" />
          <button
            className="dropdown-item button is-white is-fullwidth is-justify-content-flex-start"
            type="button"
            onClick={() => signOut({redirectUrl: "/"})}
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
}
