import type {Metadata} from "next";
import {notFound} from "next/navigation";

import "@/styles/signup.scss";

import EventList from "@/components/EventList";
import PillContainer from "@/components/PillContainer";
import UserLinksViewer from "@/components/UserLinksViewer";
import {DEFAULT_AVATAR} from "@/constants/user";
import {getEventsForUser, getUserByUsername, mediaUrl} from "@/lib/strapi";

type Props = {params: Promise<{username: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {username} = await params;

  return {title: `${decodeURIComponent(username)} · Que sale?`};
}

export default async function UserPage({params}: Props) {
  const username = decodeURIComponent((await params).username);
  const [user, events] = await Promise.all([
    getUserByUsername(username),
    getEventsForUser(username),
  ]);

  if (!user) notFound();

  const {avatar, fullname, age, gender, categories, links} = user;

  return (
    <div className="container is-primary-background">
      <h1 className="is-size-2 has-text-weight-semibold">{user.username}</h1>
      <div className="columns">
        <div className="column signup-image-container px-4">
          <img
            alt={user.username}
            className="avatar"
            src={mediaUrl(avatar, "medium") ?? DEFAULT_AVATAR}
          />
        </div>

        <div className="form-container columns">
          <div className="column is-half is-flex is-flex-direction-column is-flex-row-gap-2 px-4">
            {fullname && (
              <>
                <label>Nombre Completo</label>
                <h2>{fullname}</h2>
              </>
            )}

            {age !== null && (
              <>
                <label>Edad</label>
                <h2>{age}</h2>
              </>
            )}

            {gender && (
              <>
                <label>Genero</label>
                <h2>{gender.name}</h2>
              </>
            )}

            <label>Categorias</label>
            <PillContainer categories={categories} />
          </div>
          <div className="column is-half">
            {links.length > 0 && (
              <>
                <label>Links</label>
                <UserLinksViewer links={links} />
              </>
            )}
          </div>
        </div>
      </div>

      <div>
        <h4 className="is-size-4 has-text-weight-semibold">Ultimos Eventos donde participo</h4>
        <EventList events={events} />
      </div>
    </div>
  );
}
