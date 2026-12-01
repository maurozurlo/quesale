const os = require('os');
const path = require('path');

/**
 * Tests use a throwaway SQLite file in the system temp folder, never the real `.tmp/data.db`.
 * Hardcoded on purpose so DATABASE_* values from `.env` can't leak in here.
 * tests/helpers/strapi.js checks this before running anything and deletes the file after.
 */
module.exports = () => ({
  connection: {
    client: 'sqlite',
    connection: {
      filename: path.join(os.tmpdir(), `quesale-test-${process.pid}.db`),
    },
    useNullAsDefault: true,
  },
});
