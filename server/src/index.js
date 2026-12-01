'use strict';

/**
 * Permissions the Public role must never have. Users sign in with Clerk (in the Next.js
 * client), so Strapi's own auth endpoints are unused, and uploads go through the client's
 * API token instead of being open to anyone. Removed on every boot so the admin panel
 * can't accidentally re-open them.
 */
const PUBLIC_DENIED_ACTIONS = [
  'plugin::users-permissions.auth.callback',
  'plugin::users-permissions.auth.connect',
  'plugin::users-permissions.auth.emailConfirmation',
  'plugin::users-permissions.auth.forgotPassword',
  'plugin::users-permissions.auth.register',
  'plugin::users-permissions.auth.resetPassword',
  'plugin::users-permissions.auth.sendEmailConfirmation',
  'plugin::upload.content-api.find',
  'plugin::upload.content-api.findOne',
  'plugin::upload.content-api.upload',
  'plugin::upload.content-api.destroy',
];

async function lockDownPublicRole(strapi) {
  const publicRole = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'public' } });

  if (!publicRole) return;

  const removed = await strapi.db.query('plugin::users-permissions.permission').deleteMany({
    where: { role: publicRole.id, action: { $in: PUBLIC_DENIED_ACTIONS } },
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
