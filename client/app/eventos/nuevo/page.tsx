import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {auth} from "@clerk/nextjs/server";

import "@/styles/signup.scss";

import EventForm, {type EventFormValues} from "@/components/EventForm";
import {getCurrentProfile} from "@/lib/profile";
import {canOrganize, getCategories} from "@/lib/strapi";

export const metadata: Metadata = {title: "Nuevo evento · Que sale?"};

const EMPTY_EVENT: EventFormValues = {
  title: "",
  description: "",
  date: "",
  location: "",
  hidden_location: false,
  price: "",
  isFree: false,
  categories: [],
  posterId: null,
  posterUrl: null,
  canceled: false,
};

export default async function NewEventPage() {
  const {userId} = await auth();

  if (!userId) redirect("/ingresar?redirect_url=/eventos/nuevo");

  const [profile, categories] = await Promise.all([getCurrentProfile(), getCategories()]);

  if (!profile) redirect("/ingresar?redirect_url=/eventos/nuevo");

  if (!canOrganize(profile.eventRole)) {
    return (
      <div className="container is-primary-background has-text-centered">
        <h1 className="is-size-3 has-text-weight-semibold">¿Organizás eventos?</h1>
        <p className="my-4">
          Para publicar eventos, elegí <strong>Organizo eventos</strong> o{" "}
          <strong>¡Las dos cosas!</strong> en tu perfil.
        </p>
        <Link className="primary-button" href="/perfil">
          Ir a mi perfil
        </Link>
      </div>
    );
  }

  return (
    <div className="container is-primary-background">
      <h1 className="is-size-3 has-text-weight-semibold">Nuevo evento</h1>
      <EventForm categories={categories} initial={EMPTY_EVENT} />
    </div>
  );
}
