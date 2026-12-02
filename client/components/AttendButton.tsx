"use client";

import {SignInButton} from "@clerk/nextjs";
import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";

import {setGoing} from "@/app/eventos/[slug]/actions";

type Props = {
  documentId: string;
  /** Null when signed out. */
  going: boolean | null;
};

/** "Voy" on an upcoming event. Signed-out visitors get Clerk's sign-in modal first. */
export default function AttendButton({documentId, going}: Props) {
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

  const toggle = () =>
    startTransition(async () => {
      const result = await setGoing(documentId, !going);

      if (!result.ok) {
        setMessage(result.message);

        return;
      }

      setMessage(null);
      router.refresh();
    });

  return (
    <div className="attend">
      {going ? (
        <>
          <span className="attend-going">✓ Vas</span>
          <button className="link-button" disabled={isPending} type="button" onClick={toggle}>
            Ya no voy
          </button>
        </>
      ) : (
        <button className="primary-button" disabled={isPending} type="button" onClick={toggle}>
          {isPending ? "…" : "Voy"}
        </button>
      )}
      {message && <small className="has-text-danger">{message}</small>}
    </div>
  );
}
