"use client";

import type {LocationRequestStatus} from "@/lib/strapi";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";

import {reviewRequest} from "@/app/eventos/[slug]/actions";
import {DEFAULT_AVATAR} from "@/constants/user";

export type RequestItem = {
  documentId: string;
  status: LocationRequestStatus;
  username: string | null;
  avatarUrl: string | null;
};

const STATUS_TAGS: Record<LocationRequestStatus, {label: string; className: string}> = {
  pending: {label: "Esperando", className: "is-warning"},
  approved: {label: "Ve la dirección", className: "is-success"},
  rejected: {label: "Rechazado", className: "is-light"},
};

/** The organizer's view of who asked for a hidden address, with approve / reject. */
export default function LocationRequestList({requests}: {requests: RequestItem[]}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  const answer = (documentId: string, status: "approved" | "rejected") => {
    setBusyId(documentId);
    startTransition(async () => {
      const result = await reviewRequest(documentId, status);

      setBusyId(null);
      if (!result.ok) {
        setMessage(result.message);

        return;
      }

      setMessage(null);
      router.refresh();
    });
  };

  return (
    <div className="box location-requests">
      <h6 className="title is-6 mb-2">Pedidos de dirección</h6>
      {requests.length === 0 ? (
        <p className="has-text-grey">
          Todavía nadie pidió la dirección. Cuando alguien la pida, aparece acá.
        </p>
      ) : (
        <ul>
          {requests.map(({documentId, status, username, avatarUrl}) => {
            const tag = STATUS_TAGS[status];
            const isBusy = busyId === documentId;

            return (
              <li key={documentId}>
                <img alt="" className="avatar" src={avatarUrl ?? DEFAULT_AVATAR} />
                {username ? (
                  <Link href={`/usuarios/${username}`}>{username}</Link>
                ) : (
                  <span className="has-text-grey">Usuario borrado</span>
                )}
                <span className={`tag ${tag.className}`}>{tag.label}</span>
                <span className="actions">
                  {status !== "approved" && (
                    <button
                      className={status === "pending" ? "primary-button" : "link-button"}
                      disabled={isBusy}
                      type="button"
                      onClick={() => answer(documentId, "approved")}
                    >
                      Aprobar
                    </button>
                  )}
                  {status === "pending" && (
                    <button
                      className="outline-button"
                      disabled={isBusy}
                      type="button"
                      onClick={() => answer(documentId, "rejected")}
                    >
                      Rechazar
                    </button>
                  )}
                  {status === "approved" && (
                    <button
                      className="link-button"
                      disabled={isBusy}
                      type="button"
                      onClick={() => answer(documentId, "rejected")}
                    >
                      Quitar acceso
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {message && <small className="has-text-danger">{message}</small>}
    </div>
  );
}
