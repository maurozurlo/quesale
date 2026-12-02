// Loaded by Jest before each test file (see "jest.setupFiles" in package.json).
// Strapi doesn't override variables that are already set, so these win over `.env`.
Object.assign(process.env, {
  NODE_ENV: 'test',
  APP_KEYS: 'testKeyA,testKeyB',
  API_TOKEN_SALT: 'test-api-token-salt',
  ADMIN_JWT_SECRET: 'test-admin-jwt-secret',
  TRANSFER_TOKEN_SALT: 'test-transfer-token-salt',
  JWT_SECRET: 'test-jwt-secret',
  ENCRYPTION_KEY: 'dGVzdC1lbmNyeXB0aW9uLWtleQ==',
  DATABASE_CLIENT: 'sqlite',
  STRAPI_TELEMETRY_DISABLED: 'true',
  STRAPI_DISABLE_UPDATE_NOTIFICATION: 'true',
  // Never reach the real Nominatim: tests stub `fetch` for it (see tests/helpers/nominatim.js).
  NOMINATIM_URL: 'http://nominatim.test',
  NOMINATIM_MIN_INTERVAL_MS: '0',
});
