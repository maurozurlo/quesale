"use client";

import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";

import type {UserLocation} from "@/lib/geo";

import {
  type LocateResult,
  forgetLocation,
  locateByCoordinates,
  locateByQuery,
} from "@/app/ubicacion/actions";

import Icon from "./Icon";
import "./LocationPicker.scss";

/**
 * "¿Por dónde andás?": share the device's location or type a barrio, to sort events by
 * distance. Saved in a cookie on this browser only (see app/ubicacion/actions.ts).
 */
export default function LocationPicker({location}: {location: UserLocation | null}) {
  const [isEditing, setIsEditing] = useState(!location);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const isBusy = isLocating || isPending;

  const finish = (result: LocateResult) => {
    if (!result.ok) {
      setMessage(result.message);

      return;
    }

    setMessage(null);
    setQuery("");
    setIsEditing(false);
    router.refresh();
  };

  const useDeviceLocation = () => {
    if (!("geolocation" in navigator)) {
      setMessage("Tu navegador no comparte la ubicación. Escribí tu barrio.");

      return;
    }

    setMessage(null);
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({coords}) => {
        setIsLocating(false);
        startTransition(async () =>
          finish(await locateByCoordinates(coords.latitude, coords.longitude)),
        );
      },
      (error) => {
        setIsLocating(false);
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "No nos diste permiso para ver tu ubicación. Podés escribir tu barrio."
            : "No pudimos saber dónde estás. Probá escribiendo tu barrio.",
        );
      },
      {enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000},
    );
  };

  const search = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => finish(await locateByQuery(query)));
  };

  const forget = () =>
    startTransition(async () => {
      await forgetLocation();
      setIsEditing(true);
      router.refresh();
    });

  if (location && !isEditing) {
    return (
      <div className="location-picker">
        <Icon name="map" />
        <span>
          Cerca de <strong>{location.label}</strong>
        </span>
        <button className="link-button" type="button" onClick={() => setIsEditing(true)}>
          Cambiar
        </button>
        <button className="link-button" disabled={isBusy} type="button" onClick={forget}>
          Olvidar
        </button>
      </div>
    );
  }

  return (
    <div className="location-picker is-editing">
      <div className="location-picker-row">
        <Icon name="map" />
        <span className="has-text-weight-semibold">¿Por dónde andás?</span>
        <button
          className="outline-button"
          disabled={isBusy}
          type="button"
          onClick={useDeviceLocation}
        >
          {isLocating ? "Buscando…" : "Usar mi ubicación"}
        </button>
        <span className="has-text-grey">o</span>
        <form className="location-search" onSubmit={search}>
          <input
            aria-label="Tu barrio o dirección"
            maxLength={100}
            placeholder="Tu barrio o dirección"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="primary-button" disabled={isBusy || !query.trim()} type="submit">
            {isPending && !isLocating ? "…" : "Buscar"}
          </button>
        </form>
        {location && (
          <button className="link-button" type="button" onClick={() => setIsEditing(false)}>
            Cancelar
          </button>
        )}
      </div>
      {message && <small className="has-text-danger is-block">{message}</small>}
      <small className="has-text-grey is-block">
        Queda guardada solo en este navegador. Usamos OpenStreetMap para ubicar el barrio.
      </small>
    </div>
  );
}
