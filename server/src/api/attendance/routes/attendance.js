'use strict';

/**
 * Server-to-server endpoints for signed-in visitors, used by the Next.js client
 * (authenticated with the "Next.js client" API token, see scripts/client-token-permissions.js).
 * The Clerk user is identified by `clerkId`, as in the profile and organizer endpoints.
 *
 * The read action is not called `find`/`findOne`: read-only API tokens may call any action
 * with those names.
 */
module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/attendance/events/:documentId',
      handler: 'attendance.state',
    },
    {
      method: 'PUT',
      path: '/attendance/events/:documentId',
      handler: 'attendance.update',
    },
    {
      method: 'POST',
      path: '/attendance/events/:documentId/location-request',
      handler: 'attendance.requestLocation',
    },
    {
      method: 'DELETE',
      path: '/attendance/events/:documentId/location-request',
      handler: 'attendance.withdrawLocationRequest',
    },
  ],
};
