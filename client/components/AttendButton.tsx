"use client";

import {SignInButton} from "@clerk/nextjs";
import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";

import {setGoing} from "@/app/eventos/[slug]/actions";

type Props = {
  documentId: string;
  /** Null when signed out. */
  going: boolean | null;
  /** Whether their name shows in the list. */
  announced: boolean;
};

/**
 * "Voy" on an upcoming event. It counts right away without showing the name, then asks
 * whether to show it in the list. Signed-out visitors get Clerk's sign-in modal first.
 */
export default function AttendButton({documentId, going, announced}: Props) {
  const [isAsking, setIsAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  if (going === null) {
    return (
      <div className="attend">
        <SignInButton mode="modal">
          <button className="primary-button" type="button">
            Voy
          </button>
        </SignInButton>
        <small className="has-text-grey">Ingresá para sumarte.</small>
      </div>
    );
  }

  const save = (nextGoing: boolean, announce?: boolean, then?: () => void) =>
    startTransition(async () => {
      const result = await setGoing(documentId, nextGoing, announce);

      if (!result.ok) {
        setMessage(result.message);

        return;
      }

      setMessage(null);
      then?.();
      router.refresh();
    });

  const error = message && <small className="has-text-danger">{message}</small>;

  if (!going) {
    return (
      <div className="attend">
        <button
          className="primary-button"
          disabled={isPending}
          type="button"
          onClick={() => save(true, undefined, () => setIsAsking(true))}
        >
          {isPending ? "…" : "Voy"}
        </button>
        {error}
      </div>
    );
  }

  if (isAsking) {
    return (
      <div className="attend is-asking">
        <span>
          <strong>¡Listo, vas!</strong> ¿Querés que tu nombre aparezca en la lista?
        </span>
        <span className="attend-actions">
          <button
            className="primary-button"
            disabled={isPending}
            type="button"
            onClick={() => save(true, true, () => setIsAsking(false))}
          >
            Sí, mostralo
          </button>
          <button
            className="outline-button"
            disabled={isPending}
            type="button"
            onClick={() => setIsAsking(false)}
          >
            No
          </button>
        </span>
        <small className="has-text-grey">Igual te contamos entre quienes van.</small>
        {error}
      </div>
    );
  }

  return (
    <div className="attend">
      <span className="attend-going">✓ Vas</span>
      <span className="has-text-grey">
        {announced ? "Tu nombre aparece en la lista." : "Tu nombre no aparece en la lista."}
      </span>
      <button
        className="link-button"
        disabled={isPending}
        type="button"
        onClick={() => save(true, !announced)}
      >
        {announced ? "Ocultarlo" : "Mostrarlo"}
      </button>
      <button
        className="link-button"
        disabled={isPending}
        type="button"
        onClick={() => save(false)}
      >
        Ya no voy
      </button>
      {error}
    </div>
  );
}
