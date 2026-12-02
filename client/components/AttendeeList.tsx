"use client";

import Link from "next/link";
import {Fragment, useId, useRef} from "react";

import "./AttendeeList.scss";

export type Attendee = {id: number; username: string; isOrganizer: boolean};

type Props = {
  /** The people who show their name, organizer first. */
  attendees: Attendee[];
  /** Everyone else who's going: they count, but their names aren't shown. */
  unnamed: number;
  /** "Van" or "Fueron", for the dialog's title. */
  title: string;
};

/** How many names show inline before "Ver más". */
const INLINE_NAMES = 10;

const people = (count: number) => `${count} ${count === 1 ? "persona" : "personas"}`;

function Name({attendee}: {attendee: Attendee}) {
  return (
    <>
      <Link href={`/usuarios/${attendee.username}`}>{attendee.username}</Link>
      {attendee.isOrganizer && <span className="tag is-warning is-light ml-1">Organiza</span>}
    </>
  );
}

/**
 * "el_gato_bob Organiza, ana, beto y 12 personas más · Ver más". The full list opens in a
 * scrollable dialog (a native <dialog>: Esc and clicking outside close it).
 */
export default function AttendeeList({attendees, unnamed, title}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const shown = attendees.slice(0, INLINE_NAMES);
  const rest = attendees.length - shown.length + unnamed;
  const hasMore = attendees.length > shown.length;
  const total = attendees.length + unnamed;

  // "a, b y c", or "a, b, c y 3 personas más"
  const separator = (index: number) => {
    if (index === 0) return "";

    return rest === 0 && index === shown.length - 1 ? " y " : ", ";
  };

  return (
    <>
      <p className="attendee-list">
        {shown.map((attendee, index) => (
          <Fragment key={attendee.id}>
            {separator(index)}
            <Name attendee={attendee} />
          </Fragment>
        ))}
        {rest > 0 && (shown.length > 0 ? ` y ${people(rest)} más` : people(rest))}
        {hasMore && (
          <>
            {" · "}
            <button
              className="link-button"
              type="button"
              onClick={() => dialog.current?.showModal()}
            >
              Ver más
            </button>
          </>
        )}
      </p>

      {hasMore && (
        <dialog
          ref={dialog}
          aria-labelledby={titleId}
          className="attendee-dialog"
          onClick={(event) => {
            // The dialog has no padding, so a click on it (not its content) is on the backdrop.
            if (event.target === event.currentTarget) dialog.current?.close();
          }}
        >
          <div className="attendee-dialog-content">
            <header>
              <h2 className="title is-5 mb-0" id={titleId}>
                {title} ({total})
              </h2>
              <button
                aria-label="Cerrar"
                className="delete"
                type="button"
                onClick={() => dialog.current?.close()}
              />
            </header>
            <ul>
              {attendees.map((attendee) => (
                <li key={attendee.id}>
                  <Name attendee={attendee} />
                </li>
              ))}
            </ul>
            {unnamed > 0 && <p className="has-text-grey">y {people(unnamed)} más</p>}
          </div>
        </dialog>
      )}
    </>
  );
}
