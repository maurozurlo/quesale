"use client";

import classNames from "classnames";

import type {EventRole} from "@/lib/strapi";

import FieldErrors from "./FieldErrors";

import "./EventRolePicker.scss";

export const EVENT_ROLE_OPTIONS: {value: EventRole; title: string; hint: string}[] = [
  {value: "attendee", title: "Voy a eventos", hint: "Quiero enterarme qué sale"},
  {value: "organizer", title: "Organizo eventos", hint: "Quiero publicar lo que armo"},
  {value: "both", title: "¡Las dos cosas!", hint: "Voy y también organizo"},
];

type Props = {
  value: EventRole | "";
  onChange: (value: EventRole) => void;
  errors?: string[];
};

/** "Yo… voy a eventos / organizo eventos / ¡las dos cosas!" */
export default function EventRolePicker({value, onChange, errors = []}: Props) {
  return (
    <fieldset className="event-role-picker">
      <legend>Yo…</legend>
      <div className="event-role-options">
        {EVENT_ROLE_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={classNames("event-role-option", {"is-selected": value === option.value})}
          >
            <input
              checked={value === option.value}
              name="eventRole"
              type="radio"
              value={option.value}
              onChange={() => onChange(option.value)}
            />
            <span className="event-role-title">{option.title}</span>
            <small>{option.hint}</small>
          </label>
        ))}
      </div>
      <FieldErrors errors={errors} />
    </fieldset>
  );
}
