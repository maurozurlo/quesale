const request = require('supertest');

const { setupStrapi, teardownStrapi } = require('./helpers/strapi');
const { createApiToken, expectDenied, grantPublic, publicActions } = require('./helpers/fixtures');

let app;
let http;

beforeAll(async () => {
  app = await setupStrapi();
  http = request(app.server.httpServer);
});

afterAll(async () => {
  await teardownStrapi(app);
});

describe('Public role lockdown (src/index.js)', () => {
  it("removes Strapi's own auth endpoints and anonymous uploads", async () => {
    const actions = await publicActions(app);

    expect(actions.filter((a) => a.startsWith('plugin::users-permissions.auth.'))).toEqual([]);
    expect(actions.filter((a) => a.startsWith('plugin::upload.'))).toEqual([]);
  });

  it('blocks registering through Strapi', async () => {
    const res = await http
      .post('/api/auth/local/register')
      .send({ username: 'intruder', email: 'intruder@example.com', password: 'Password123!' });

    expectDenied(res);
  });

  it('blocks anonymous uploads', async () => {
    const res = await http.post('/api/upload').attach('files', Buffer.from('hi'), 'hi.txt');

    expectDenied(res);
  });

  it('re-applies on every boot, even if the permissions were granted again', async () => {
    await grantPublic(app, ['plugin::upload.content-api.upload']);
    expect(await publicActions(app)).toContain('plugin::upload.content-api.upload');

    await require('../src/index').bootstrap({ strapi: app });

    expect(await publicActions(app)).not.toContain('plugin::upload.content-api.upload');
  });

  it('keeps the token-only endpoints, attendance and location requests closed', async () => {
    const tokenOnly = [
      'api::profile.profile.update',
      'api::organizer.organizer.create',
      'api::geo.geo.search',
      'api::event-attend.event-attend.find',
      'api::location-request.location-request.find',
    ];

    await grantPublic(app, [...tokenOnly, 'api::event.event.find']);
    await require('../src/index').bootstrap({ strapi: app });

    const actions = await publicActions(app);

    expect(actions.filter((action) => tokenOnly.includes(action))).toEqual([]);
    expect(actions).toContain('api::event.event.find');
  });
});

describe('public user data', () => {
  beforeAll(async () => {
    // The real database grants this so event pages can show organizers and participants.
    await grantPublic(app, ['plugin::users-permissions.user.find']);

    const token = await createApiToken(app);

    await http
      .post('/api/profile/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ clerkId: 'user_public', create: true, email: 'secret@example.com' });
  });

  it('never returns email or clerkId', async () => {
    const res = await http.get('/api/users');

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const user of res.body) {
      expect(user).not.toHaveProperty('email');
      expect(user).not.toHaveProperty('clerkId');
      expect(user).not.toHaveProperty('password');
    }
  });

  it('cannot be used to check whether an email is registered', async () => {
    const byEmail = (email) => http.get('/api/users').query({ 'filters[email][$eq]': email });
    const existing = await byEmail('secret@example.com');
    const missing = await byEmail('nobody@example.com');

    expect(existing.status).toBe(missing.status);
    expect(existing.body).toEqual(missing.body);
  });
});
