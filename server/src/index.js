'use strict';

const { geocodeOnSave } = require('./api/event/location');

/**
 * Permissions the Public role must never have. Matched by prefix so actions added by future
 * Strapi versions (e.g. `auth.refresh` in Strapi 5) are covered too. Removed on every boot
 * so the admin panel can't accidentally re-open them.
 *
 * - Users sign in with Clerk (in the Next.js client), so Strapi's own auth endpoints are
 *   unused, and uploads go through the client's API token instead of being open to anyone.
 * - The profile, organizer, attendance and geo endpoints trust the `clerkId` they are sent,
 *   so only the Next.js server (with its API token) may call them.
 * - Location requests say who wants to go where, and would leak the address of
 *   hidden-location events through `populate`.
 */
const PUBLIC_DENIED_PREFIXES = [
  'plugin::users-permissions.auth.',
  'plugin::upload.',
  'api::profile.',
  'api::organizer.',
  'api::attendance.',
  'api::geo.',
  'api::location-request.',
];

async function lockDownPublicRole(strapi) {
  const publicRole = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'public' } });

  if (!publicRole) return;

  const removed = await strapi.db.query('plugin::users-permissions.permission').deleteMany({
    where: {
      role: publicRole.id,
      $or: PUBLIC_DENIED_PREFIXES.map((prefix) => ({ action: { $startsWith: prefix } })),
    },
  });

  if (removed?.count) {
    strapi.log.info(`[permissions] Removed ${removed.count} permission(s) from the Public role`);
  }
}

module.exports = {
  register({ strapi }) {
    // Look up coordinates and barrio when an event's address is saved (see api/event/location.js).
    strapi.documents.use(geocodeOnSave(strapi));
  },

  async bootstrap({ strapi }) {
    await lockDownPublicRole(strapi);
  },
};
