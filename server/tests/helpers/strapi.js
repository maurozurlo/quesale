const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

const TEST_DB = path.join(os.tmpdir(), `quesale-test-${process.pid}.db`);

function removeTestDb() {
  for (const file of [TEST_DB, `${TEST_DB}-journal`, `${TEST_DB}-wal`, `${TEST_DB}-shm`]) {
    fs.rmSync(file, { force: true });
  }
}

/**
 * Boot Strapi against a fresh, empty database (config/env/test/database.js).
 * No HTTP port is opened; use supertest on `app.server.httpServer`.
 */
async function setupStrapi() {
  removeTestDb();

  const app = await createStrapi(await compileStrapi()).load();
  const filename = path.resolve(app.config.get('database.connection.connection.filename'));

  if (filename.toLowerCase() !== TEST_DB.toLowerCase()) {
    await app.destroy();
    throw new Error(`Refusing to run tests against ${filename}; expected ${TEST_DB}`);
  }

  await app.server.mount();

  return app;
}

async function teardownStrapi(app) {
  await app?.destroy();
  removeTestDb();
}

module.exports = { setupStrapi, teardownStrapi };
