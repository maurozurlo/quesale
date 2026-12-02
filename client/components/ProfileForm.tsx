"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";

import {type EventRole, type Option, canOrganize} from "@/lib/strapi";

import {saveProfile} from "@/app/perfil/actions";
import {
  empty,
  numberHigherThan,
  oneOptionSelected,
  username as usernameRule,
  validate,
} from "@/lib/validators";

import EventRolePicker from "./EventRolePicker";
import FieldErrors from "./FieldErrors";
import ImageUploading from "./ImageUploading";
import UserLinksEditor, {type UserLink} from "./UserLinksEditor";

type FormValues = {
  username: string;
  fullname: string;
  age: string;
  eventRole: EventRole | "";
  gender: string;
  categories: string[];
  links: UserLink[];
  avatarId: number | null;
  avatarUrl: string | null;
};

type Field =
  "username" | "fullname" | "age" | "eventRole" | "gender" | "categories" | "links" | "avatar";
type Errors = Partial<Record<Field, string[]>>;

type Props = {
  initial: FormValues;
  genders: Option[];
  categories: Option[];
};

/** "Completa tu perfil": edits the signed-in user's Strapi profile. */
export default function ProfileForm({initial, genders, categories}: Props) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<{type: "success" | "error"; message: string} | null>(null);
  const [isSaving, startSaving] = useTransition();
  const router = useRouter();

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((current) => ({...current, [key]: value}));

  const toggleCategory = (documentId: string) =>
    set(
      "categories",
      values.categories.includes(documentId)
        ? values.categories.filter((id) => id !== documentId)
        : [...values.categories, documentId],
    );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);

    const nextErrors: Errors = {
      username: validate(values.username.trim(), [usernameRule]),
      fullname: validate(values.fullname, [empty]),
      age: validate(values.age, [empty, numberHigherThan(18)]),
      eventRole: values.eventRole ? [] : ["Contanos si vas, organizás o las dos cosas"],
      categories: validate(values.categories, [oneOptionSelected]),
    };

    setErrors(nextErrors);
    if (Object.values(nextErrors).some((list) => list?.length)) return;

    startSaving(async () => {
      const result = await saveProfile({
        username: values.username.trim(),
        fullname: values.fullname.trim(),
        age: values.age,
        eventRole: values.eventRole || null,
        gender: values.gender || null,
        categories: values.categories,
        links: values.links,
        avatar: values.avatarId,
      });

      if (result.ok) {
        setStatus({type: "success", message: "¡Perfil guardado!"});
        set("username", result.username);
        router.refresh(); // update the navbar avatar
      } else {
        setStatus({type: "error", message: result.message});
        setErrors(
          Object.fromEntries(
            Object.entries(result.fieldErrors ?? {}).map(([field, message]) => [field, [message]]),
          ),
        );
      }
    });
  };

  return (
    <form noValidate onSubmit={handleSubmit}>
      <EventRolePicker
        value={values.eventRole}
        onChange={(eventRole) => set("eventRole", eventRole)}
      />
      <div className="px-6">
        <FieldErrors errors={errors.eventRole ?? []} />
      </div>

      <div className="columns">
        <div className="column signup-image-container">
          <ImageUploading
            initialUrl={values.avatarUrl}
            onUploaded={(file) => {
              set("avatarId", file?.id ?? null);
              set("avatarUrl", file?.url ?? null);
            }}
          />
          <FieldErrors errors={errors.avatar ?? []} />
        </div>

        <div className="form-container columns">
          <div className="column">
            <div className="form-group">
              <label htmlFor="username">Nombre de usuario</label>
              <input
                autoComplete="username"
                id="username"
                name="username"
                placeholder="tu_usuario"
                type="text"
                value={values.username}
                onChange={(e) => set("username", e.target.value)}
              />
              <small>
                Aparece en la dirección de tu perfil: /usuarios/{values.username || "…"}
              </small>
              <FieldErrors errors={errors.username ?? []} />

              <label htmlFor="fullname">Nombre</label>
              <input
                autoComplete="name"
                id="fullname"
                name="fullname"
                placeholder="Tu nombre"
                type="text"
                value={values.fullname}
                onChange={(e) => set("fullname", e.target.value)}
              />
              <FieldErrors errors={errors.fullname ?? []} />

              <label htmlFor="age">Edad</label>
              <input
                id="age"
                max={120}
                min={18}
                name="age"
                placeholder="Tu edad"
                type="number"
                value={values.age}
                onChange={(e) => set("age", e.target.value)}
              />
              <FieldErrors errors={errors.age ?? []} />

              <label htmlFor="gender">Genero</label>
              <select
                id="gender"
                name="gender"
                value={values.gender}
                onChange={(e) => set("gender", e.target.value)}
              >
                <option value="">Elegí una opción</option>
                {genders.map(({documentId, name}) => (
                  <option key={documentId} value={documentId}>
                    {name}
                  </option>
                ))}
              </select>
              <FieldErrors errors={errors.gender ?? []} />

              <label>Categorias</label>
              <small>Elegí las que más representan tu perfil:</small>
              <div className="categories-container">
                {categories.map(({documentId, name}) => (
                  <label key={documentId} className="checkbox">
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
            </div>
          </div>
          <div className="column">
            <UserLinksEditor links={values.links} onChange={(links) => set("links", links)} />
            <div className="px-6">
              <FieldErrors errors={errors.links ?? []} />
            </div>
          </div>
        </div>
      </div>

      <div className="signup-footer mt-4">
        <span>
          {status && (
            <span className={status.type === "success" ? "has-text-success" : "has-text-danger"}>
              {status.message}{" "}
              {status.type === "success" && (
                <>
                  <Link className="has-text-link" href={`/usuarios/${values.username}`}>
                    Ver mi perfil
                  </Link>
                  {canOrganize(values.eventRole || null) && (
                    <>
                      {" · "}
                      <Link className="has-text-link" href="/eventos/nuevo">
                        Crear un evento
                      </Link>
                    </>
                  )}
                </>
              )}
            </span>
          )}
        </span>
        <button className="primary-button" disabled={isSaving} type="submit">
          {isSaving ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
