'use strict';

/**
 * Permissions the Public role must never have. Users sign in with Clerk (in the Next.js
 * client), so Strapi's own auth endpoints are unused, and uploads go through the client's
 * API token instead of being open to anyone. Matched by prefix so actions added by future
 * Strapi versions (e.g. `auth.refresh` in Strapi 5) are covered too. Removed on every boot
 * so the admin panel can't accidentally re-open them.
 */
const PUBLIC_DENIED_PREFIXES = ['plugin::users-permissions.auth.', 'plugin::upload.'];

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
  register(/* { strapi } */) {},

  async bootstrap({ strapi }) {
    await lockDownPublicRole(strapi);
  },
};
