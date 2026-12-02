const crypto = require('crypto');

const USER = 'plugin::users-permissions.user';
const ROLE = 'plugin::users-permissions.role';
const PERMISSION = 'plugin::users-permissions.permission';

/** A content-API token like the one scripts/create-client-token.js makes. */
async function createApiToken(app, { type = 'custom', permissions } = {}) {
  const { accessKey } = await app.service('admin::api-token-content-api').create({
    name: `test-${crypto.randomUUID()}`,
    type,
    permissions:
      type === 'custom'
        ? permissions ?? [
            'api::profile.profile.sync',
            'api::profile.profile.update',
            'api::organizer.organizer.findOne',
            'api::organizer.organizer.create',
            'api::organizer.organizer.update',
            'api::geo.geo.search',
            'api::geo.geo.reverse',
            'plugin::upload.content-api.upload',
          ]
        : undefined,
    lifespan: null,
  });

  return accessKey;
}

const createPublished = (app, uid, data) => app.documents(uid).create({ data, status: 'published' });

const createCategory = (app, name) => createPublished(app, 'api::category.category', { name });
const createGender = (app, name) => createPublished(app, 'api::gender.gender', { name });

/** An uploaded-file record (no file is written to public/uploads). */
function createFile(app, { mime = 'image/png', ext = '.png' } = {}) {
  const hash = crypto.randomBytes(6).toString('hex');

  return app.documents('plugin::upload.file').create({
    data: {
      name: `test${ext}`,
      hash,
      ext,
      mime,
      size: 1,
      url: `/uploads/${hash}${ext}`,
      provider: 'local',
      folderPath: '/',
    },
  });
}

/** A pre-Clerk account, like the users created with Strapi's own register endpoint. */
async function createLocalUser(app, { username, email }) {
  const role = await app.db.query(ROLE).findOne({ where: { type: 'authenticated' } });

  return app.plugin('users-permissions').service('user').add({
    username,
    email,
    password: 'Password123!',
    provider: 'local',
    confirmed: true,
    blocked: false,
    role: role.id,
  });
}

async function grantPublic(app, actions) {
  const role = await app.db.query(ROLE).findOne({ where: { type: 'public' } });

  for (const action of actions) {
    await app.db.query(PERMISSION).create({ data: { action, role: role.id } });
  }
}

async function publicActions(app) {
  const role = await app.db.query(ROLE).findOne({ where: { type: 'public' }, populate: ['permissions'] });

  return role.permissions.map(({ action }) => action);
}

const countUsers = (app, filters) => app.documents(USER).count({ filters });

module.exports = {
  createApiToken,
  createCategory,
  createGender,
  createFile,
  createLocalUser,
  grantPublic,
  publicActions,
  countUsers,
};

/**
 * Anonymous requests are refused with 403, or 401 when the Public role has no
 * permissions at all (as in a fresh test database after the lockdown).
 */
function expectDenied(res) {
  expect([401, 403]).toContain(res.status);
}

module.exports.expectDenied = expectDenied;
