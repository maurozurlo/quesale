'use strict';

/**
 * Create (or rotate) the API token the Next.js client uses to sync and update profiles,
 * manage organizers' events, look up places and upload images, and write it to
 * ../client/.env.local as STRAPI_API_TOKEN. The token is never printed.
 * Rerun it whenever PERMISSIONS changes.
 *
 *   npm run token:client      (from server/, Strapi does not need to be running)
 */
const fs = require('fs');
const path = require('path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

const TOKEN_NAME = 'Next.js client';
const PERMISSIONS = [
  'api::profile.profile.sync',
  'api::profile.profile.update',
  'api::organizer.organizer.findOne',
  'api::organizer.organizer.create',
  'api::organizer.organizer.update',
  'api::geo.geo.search',
  'api::geo.geo.reverse',
  'plugin::upload.content-api.upload',
];
const ENV_FILE = path.resolve(__dirname, '..', '..', 'client', '.env.local');

function writeEnv(key, value) {
  const line = `${key}=${value}`;
  const current = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  const next = pattern.test(current)
    ? current.replace(pattern, line)
    : `${current.replace(/\s*$/, '')}\n\n# Strapi API token for the Next.js server (npm --prefix server run token:client)\n${line}\n`;

  fs.writeFileSync(ENV_FILE, next.replace(/^\n+/, ''));
}

async function main() {
  const app = await createStrapi(await compileStrapi()).load();

  try {
    const tokens = app.service('admin::api-token-content-api');
    const existing = await app.db.query('admin::api-token').findOne({ where: { name: TOKEN_NAME } });

    if (existing) await tokens.revoke(existing.id);

    const { accessKey } = await tokens.create({
      name: TOKEN_NAME,
      description:
        'Used by the Next.js server for Clerk profiles, organizer events, place lookups and uploads.',
      type: 'custom',
      permissions: PERMISSIONS,
      lifespan: null,
    });

    writeEnv('STRAPI_API_TOKEN', accessKey);
    console.log(`${existing ? 'Rotated' : 'Created'} "${TOKEN_NAME}" API token and wrote STRAPI_API_TOKEN to ${ENV_FILE}`);
  } finally {
    await app.destroy();
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
