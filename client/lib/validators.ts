import {EMAIL_REGEX, LOOSER_URL_REGEX} from "./regex";

/**
 * Same rules as the Astro site's validators, as pure functions.
 * Each returns an error message, or null when the value is valid.
 * The Strapi profile endpoint re-validates everything on save.
 */
export type Validator = (value: unknown) => string | null;

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,35}$/;

export const empty: Validator = (value) =>
  value === undefined || value === null || String(value).trim() === ""
    ? "El campo no puede estar vacio"
    : null;

export const url: Validator = (value) =>
  typeof value === "string" && LOOSER_URL_REGEX.test(value)
    ? null
    : "El valor no parece ser una url valida";

export const email: Validator = (value) =>
  typeof value === "string" && EMAIL_REGEX.test(value)
    ? null
    : "El valor no parece ser un email valido";

export const username: Validator = (value) =>
  typeof value === "string" && USERNAME_REGEX.test(value)
    ? null
    : "Entre 3 y 35 caracteres: letras, números o guion bajo";

export const numberHigherThan =
  (min: number): Validator =>
  (value) =>
    value !== "" && Number(value) >= min ? null : "Por favor selecciona un numero valido";

export const oneOptionSelected: Validator = (value) =>
  Array.isArray(value) && value.length > 0 ? null : "Por favor selecciona una opcion";

/** Run validators in order and collect every error message. */
export function validate(value: unknown, validators: Validator[]): string[] {
  return validators.map((check) => check(value)).filter((error): error is string => !!error);
}
