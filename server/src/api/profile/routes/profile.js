'use strict';

/**
 * Server-to-server endpoints used by the Next.js client (authenticated with the
 * "Next.js client" API token, see scripts/create-client-token.js).
 *
 * Users sign in with Clerk; Strapi keeps their public profile, linked by `clerkId`.
 */
module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/profile/sync',
      handler: 'profile.sync',
    },
    {
      method: 'PUT',
      path: '/profile',
      handler: 'profile.update',
    },
  ],
};
