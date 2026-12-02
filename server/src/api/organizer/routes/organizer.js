'use strict';

/**
 * Server-to-server endpoints for organizers, used by the Next.js client (authenticated with
 * the "Next.js client" API token, see scripts/create-client-token.js). The Clerk user is
 * identified by `clerkId`, as in the profile endpoints.
 */
module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/organizer/events/:documentId',
      handler: 'organizer.findOne',
    },
    {
      method: 'POST',
      path: '/organizer/events',
      handler: 'organizer.create',
    },
    {
      method: 'PUT',
      path: '/organizer/events/:documentId',
      handler: 'organizer.update',
    },
  ],
};
