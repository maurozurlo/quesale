import {clerkMiddleware} from "@clerk/nextjs/server";

/**
 * Makes the Clerk session available to pages, layouts and route handlers.
 * Access checks live next to the protected resource (e.g. app/perfil/page.tsx,
 * app/api/images/route.ts), as Clerk recommends.
 */
export default clerkMiddleware();

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    "/((?!_next|[^?]*\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
