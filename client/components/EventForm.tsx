"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";

import type {Option} from "@/lib/strapi";

import {type EventFormInput, saveEvent} from "@/app/eventos/actions";
import {fromDateTimeLocal} from "@/lib/date";

import FieldErrors from "./FieldErrors";
import ImageUploading from "./ImageUploading";
import "./EventForm.scss";

export type EventFormValues = Omit<EventFormInput, "poster"> & {
  posterId: number | null;
  posterUrl: string | null;
};

type Field =
  "title" | "description" | "date" | "location" | "price" | "categories" | "poster" | "canceled";
type Errors = Partial<Record<Field, string[]>>;

type Props = {
  categories: Option[];
  initial: EventFormValues;
  /** Set when editing an existing event. */
  event?: {documentId: string; slug: string};
};

const DESCRIPTION_MAX = 10000;

/** Quick checks before saving. Strapi validates everything again. */
function validate(values: EventFormValues, isNew: boolean): Errors {
  const errors: Errors = {};
  const date = fromDateTimeLocal(values.date);

  if (!values.title.trim()) errors.title = ["Ponele un título"];
  if (!date) errors.date = ["Elegí el día y la hora"];
  else if (isNew && new Date(date).getTime() < Date.now()) errors.date = ["Esa fecha ya pasó"];
  if (values.location.trim().length < 3) errors.location = ["Contanos dónde es"];
  if (!values.isFree && String(values.price).trim() !== "" && !(Number(values.price) >= 0)) {
    errors.price = ["Precio inválido"];
  }
  if (!values.categories.length) errors.categories = ["Elegí al menos una categoría"];
  if (values.description.length > DESCRIPTION_MAX) {
    errors.description = [`Máximo ${DESCRIPTION_MAX} caracteres`];
  }

  return errors;
}

/** Create or edit an event ("Nuevo evento" / "Editar evento"). */
export default function EventForm({categories, initial, event}: Props) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const router = useRouter();
  const isNew = !event;

  const set = <K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) =>
    setValues((current) => ({...current, [key]: value}));

  const toggleCategory = (documentId: string) =>
    set(
      "categories",
      values.categories.includes(documentId)
        ? values.categories.filter((id) => id !== documentId)
        : [...values.categories, documentId],
    );

  const handleSubmit = (submitEvent: React.FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    setMessage(null);

    const nextErrors = validate(values, isNew);

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setMessage("Revisá los campos marcados");

      return;
    }

    startSaving(async () => {
      const result = await saveEvent(event?.documentId ?? null, {
        title: values.title,
        description: values.description,
        date: values.date,
        location: values.location,
        hidden_location: values.hidden_location,
        price: values.price,
        isFree: values.isFree,
        categories: values.categories,
        poster: values.posterId,
        canceled: values.canceled,
      });

      if (result.ok) {
        router.push(`/eventos/${result.slug}`);
        router.refresh();
      } else {
        setMessage(result.message);
        setErrors(
          Object.fromEntries(
            Object.entries(result.fieldErrors ?? {}).map(([field, error]) => [field, [error]]),
          ),
        );
      }
    });
  };

  return (
    <form noValidate className="event-form" onSubmit={handleSubmit}>
      <div className="columns">
        <div className="column is-4 signup-image-container">
          <ImageUploading
            initialUrl={values.posterUrl}
            variant="poster"
            onUploaded={(file) => {
              set("posterId", file?.id ?? null);
              set("posterUrl", file?.url ?? null);
            }}
          />
          <small className="has-text-grey mt-2">Vertical queda mejor. Hasta 5 MB.</small>
          <FieldErrors errors={errors.poster ?? []} />
        </div>

        <div className="column form-group">
          <label htmlFor="title">Título</label>
          <input
            id="title"
            maxLength={120}
            name="title"
            placeholder="Ej: Ciclo Eclipse en el Galpón"
            type="text"
            value={values.title}
            onChange={(e) => set("title", e.target.value)}
          />
          <FieldErrors errors={errors.title ?? []} />

          <label htmlFor="date">Día y hora</label>
          <input
            id="date"
            name="date"
            type="datetime-local"
            value={values.date}
            onChange={(e) => set("date", e.target.value)}
          />
          <small className="has-text-grey">Hora de Buenos Aires.</small>
          <FieldErrors errors={errors.date ?? []} />

          <label htmlFor="location">Dirección</label>
          <input
            autoComplete="street-address"
            id="location"
            maxLength={200}
            name="location"
            placeholder="Ej: Estados Unidos 523, San Telmo"
            type="text"
            value={values.location}
            onChange={(e) => set("location", e.target.value)}
          />
          <small className="has-text-grey">
            Calle y número (y el barrio si podés): con eso lo ubicamos en el mapa para que aparezca
            en «Cerca tuyo».
          </small>
          <FieldErrors errors={errors.location ?? []} />

          <label className="checkbox has-text-weight-normal">
            <input
              checked={values.hidden_location}
              type="checkbox"
              onChange={(e) => set("hidden_location", e.target.checked)}
            />{" "}
            Mantener la dirección en privado
            <small className="is-block has-text-grey mt-1">
              En la página del evento se ve solo el barrio. La dirección la pasás vos.
            </small>
          </label>

          <label htmlFor="price">Entrada</label>
          <div className="price-row">
            <input
              disabled={values.isFree}
              id="price"
              min={0}
              name="price"
              placeholder="Precio en pesos (opcional)"
              step="any"
              type="number"
              value={values.isFree ? "" : values.price}
              onChange={(e) => set("price", e.target.value)}
            />
            <label className="checkbox has-text-weight-normal">
              <input
                checked={values.isFree}
                type="checkbox"
                onChange={(e) => set("isFree", e.target.checked)}
              />{" "}
              Es gratis
            </label>
          </div>
          <FieldErrors errors={errors.price ?? []} />

          <label>Categorías</label>
          <div className="categories-container">
            {categories.map(({documentId, name}) => (
              <label key={documentId} className="checkbox has-text-weight-normal">
                <input
                  checked={values.categories.includes(documentId)}
                  name="categories"
                  type="checkbox"
                  value={documentId}
                  onChange={() => toggleCategory(documentId)}
                />{" "}
                {name}
              </label>
            ))}
          </div>
          <FieldErrors errors={errors.categories ?? []} />

          <label htmlFor="description">Descripción</label>
          <textarea
            id="description"
            maxLength={DESCRIPTION_MAX}
            name="description"
            placeholder="¿Quiénes tocan? ¿Qué hay que llevar? ¿A qué hora abren?"
            rows={10}
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
          />
          <small className="has-text-grey">
            Podés usar Markdown: **negrita**, _cursiva_, [links](https://…).
          </small>
          <FieldErrors errors={errors.description ?? []} />

          {!isNew && (
            <label className="checkbox has-text-weight-normal canceled-toggle">
              <input
                checked={values.canceled}
                type="checkbox"
                onChange={(e) => set("canceled", e.target.checked)}
              />{" "}
              Se suspendió
              <small className="is-block has-text-grey mt-1">
                Deja de aparecer en la portada y su página avisa que se suspendió.
              </small>
            </label>
          )}
        </div>
      </div>

      <div className="signup-footer mt-4">
        <span className="has-text-danger">{message}</span>
        <span className="is-flex is-flex-gap-2 is-align-items-center">
          <Link className="outline-button" href={event ? `/eventos/${event.slug}` : "/"}>
            Cancelar
          </Link>
          <button className="primary-button" disabled={isSaving} type="submit">
            {isSaving ? "Guardando…" : isNew ? "Publicar evento" : "Guardar cambios"}
          </button>
        </span>
      </div>
    </form>
  );
}
