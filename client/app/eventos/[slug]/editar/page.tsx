import type {Metadata} from "next";
import {notFound, redirect} from "next/navigation";
import {auth} from "@clerk/nextjs/server";

import "@/styles/signup.scss";

import EventForm from "@/components/EventForm";
import {toDateTimeLocal} from "@/lib/date";
import {getCategories, getEventBySlug, mediaUrl} from "@/lib/strapi";
import {getOrganizerEvent} from "@/lib/strapi-server";

type Props = {params: Promise<{slug: string}>};

export const metadata: Metadata = {title: "Editar evento · Que sale?"};

export default async function EditEventPage({params}: Props) {
  const {slug} = await params;
  const {userId} = await auth();

  if (!userId) redirect(`/ingresar?redirect_url=/eventos/${encodeURIComponent(slug)}/editar`);

  const published = await getEventBySlug(slug);

  if (!published?.documentId) notFound();

  // Null when someone else organizes it: same 404 as a missing event.
  const [event, categories] = await Promise.all([
    getOrganizerEvent(userId, published.documentId),
    getCategories(),
  ]);

  if (!event) notFound();

  return (
    <div className="container is-primary-background">
      <h1 className="is-size-3 has-text-weight-semibold">Editar evento</h1>
      <EventForm
        categories={categories}
        event={{documentId: event.documentId, slug: event.slug}}
        initial={{
          title: event.title,
          description: event.description,
          date: toDateTimeLocal(event.date),
          location: event.location,
          hidden_location: event.hidden_location,
          price: event.price && event.price > 0 ? String(event.price) : "",
          isFree: event.price === 0,
          categories: event.categories.map(({documentId}) => documentId),
          posterId: event.poster?.id ?? null,
          posterUrl: mediaUrl(event.poster, "small"),
          canceled: event.canceled,
        }}
      />
    </div>
  );
}
