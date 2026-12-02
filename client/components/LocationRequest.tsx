"use client";

import type {LocationRequestStatus} from "@/lib/strapi";

import {SignInButton} from "@clerk/nextjs";
import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";

import {askForLocation, cancelLocationRequest} from "@/app/eventos/[slug]/actions";

type Props = {
  documentId: string;
  organizer: string | null;
  /** The visitor's request: null when they haven't asked, undefined when signed out. */
  status: LocationRequestStatus | null | undefined;
  /** False once the event started or was canceled: no new requests then. */
  isOpen: boolean;
};

/** "Pedir la dirección" on a hidden-address event, and how the request is going. */
export default function LocationRequest({documentId, organizer, status, isOpen}: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const who = organizer ?? "quien organiza";

  const run = (action: () => Promise<{ok: true} | {ok: false; message: string}>) =>
    startTransition(async () => {
      const result = await action();

      if (!result.ok) {
        setMessage(result.message);

        return;
      }

      setMessage(null);
      router.refresh();
    });

  let body: React.ReactNode;

  if (status === undefined) {
    if (!isOpen) return null;
    body = (
      <>
        <span>La dirección es privada: {who} la comparte con quien aprueba.</span>
        <SignInButton mode="modal">
          <button className="link-button" type="button">
            Ingresá para pedirla
          </button>
        </SignInButton>
      </>
    );
  } else if (status === null) {
    if (!isOpen) return null;
    body = (
      <>
        <span>La dirección es privada: {who} la comparte con quien aprueba.</span>
        <button
          className="primary-button"
          disabled={isPending}
          type="button"
          onClick={() => run(() => askForLocation(documentId))}
        >
          {isPending ? "…" : "Pedir la dirección"}
        </button>
      </>
    );
  } else if (status === "pending") {
    body = (
      <>
        <span>Le pediste la dirección a {who}. Te la mostramos acá cuando te apruebe.</span>
        <button
          className="link-button"
          disabled={isPending}
          type="button"
          onClick={() => run(() => cancelLocationRequest(documentId))}
        >
          Cancelar pedido
        </button>
      </>
    );
  } else if (status === "approved") {
    body = <span className="has-text-success">✓ {who} te compartió la dirección.</span>;
  } else {
    body = <span className="has-text-grey">{who} no aprobó tu pedido.</span>;
  }

  return (
    <div className="location-request">
      {body}
      {message && <small className="has-text-danger">{message}</small>}
    </div>
  );
}
