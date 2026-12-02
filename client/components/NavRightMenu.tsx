import {auth, currentUser} from "@clerk/nextjs/server";
import {SignInButton} from "@clerk/nextjs";

import {getCurrentProfile} from "@/lib/profile";
import {canOrganize, mediaUrl} from "@/lib/strapi";

import UserMenu, {type MenuUser} from "./UserMenu";

/** "Ingresar" when signed out; the user menu (with the Strapi avatar) when signed in. */
export default async function NavRightMenu() {
  const {userId} = await auth();

  if (!userId) {
    return (
      <SignInButton mode="modal">
        <button className="primary-button" type="button">
          Ingresar
        </button>
      </SignInButton>
    );
  }

  return <UserMenu user={await getMenuUser()} />;
}

async function getMenuUser(): Promise<MenuUser> {
  try {
    const profile = await getCurrentProfile();

    if (profile) {
      return {
        username: profile.username,
        avatarUrl: mediaUrl(profile.avatar, "thumbnail"),
        canOrganize: canOrganize(profile.eventRole),
      };
    }
  } catch (error) {
    // Strapi down or misconfigured: keep the site usable, fall back to Clerk's data.
    console.error("Could not load the Strapi profile for the navbar", error);
  }

  const user = await currentUser();

  return {username: null, avatarUrl: user?.imageUrl ?? null, canOrganize: false};
}
