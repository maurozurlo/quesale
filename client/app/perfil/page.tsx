import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {auth} from "@clerk/nextjs/server";

import "@/styles/signup.scss";

import ProfileForm from "@/components/ProfileForm";
import {getCurrentProfile} from "@/lib/profile";
import {getCategories, getGenders, mediaUrl} from "@/lib/strapi";

export const metadata: Metadata = {title: "Tu perfil · Que sale?"};

export default async function ProfilePage() {
  const {userId} = await auth();

  if (!userId) redirect("/ingresar?redirect_url=/perfil");

  const [profile, genders, categories] = await Promise.all([
    getCurrentProfile(),
    getGenders(),
    getCategories(),
  ]);

  if (!profile) redirect("/ingresar?redirect_url=/perfil");

  const isNew = !profile.fullname;

  return (
    <div className="container is-primary-background">
      <header className="profile-header">
        <h1 className="is-size-3 has-text-weight-semibold">
          {isNew ? "Completa tu perfil" : "Editá tu perfil"}
        </h1>
      </header>
      <ProfileForm
        categories={categories}
        genders={genders}
        initial={{
          username: profile.username,
          fullname: profile.fullname ?? "",
          age: profile.age?.toString() ?? "",
          eventRole: profile.eventRole ?? "",
          gender: profile.gender?.documentId ?? "",
          categories: profile.categories.map(({documentId}) => documentId),
          links: profile.links.map(({name, url}) => ({name, url})),
          avatarId: profile.avatar?.id ?? null,
          avatarUrl: mediaUrl(profile.avatar, "medium"),
        }}
      />
    </div>
  );
}
