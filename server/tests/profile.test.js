const request = require('supertest');

const { setupStrapi, teardownStrapi } = require('./helpers/strapi');
const {
  countUsers,
  createApiToken,
  createCategory,
  createFile,
  createGender,
  createLocalUser,
  expectDenied,
} = require('./helpers/fixtures');

const USER = 'plugin::users-permissions.user';

let app;
let http;
let token;
let categories;
let genders;

beforeAll(async () => {
  app = await setupStrapi();
  http = request(app.server.httpServer);
  token = await createApiToken(app);
  categories = [
    await createCategory(app, 'Música'),
    await createCategory(app, 'Poesía'),
    await createCategory(app, 'Teatro'),
  ];
  genders = [await createGender(app, 'Femenino'), await createGender(app, 'Masculino')];
});

afterAll(async () => {
  await teardownStrapi(app);
});

const sync = (body, auth = token) => {
  const req = http.post('/api/profile/sync').send(body);

  return auth ? req.set('Authorization', `Bearer ${auth}`) : req;
};

const update = (clerkId, data, auth = token) => {
  const req = http.put('/api/profile').send({ clerkId, data });

  return auth ? req.set('Authorization', `Bearer ${auth}`) : req;
};

const findUser = (clerkId) =>
  app.documents(USER).findFirst({ filters: { clerkId }, populate: ['role'] });

let nextId = 0;
const newClerkId = () => `user_test_${++nextId}`;

/** Create a profile and return its clerkId and body. */
async function createProfile(details = {}) {
  const clerkId = newClerkId();
  const res = await sync({ clerkId, create: true, email: `${clerkId}@example.com`, ...details });

  expect(res.status).toBe(200);

  return { clerkId, profile: res.body.data };
}

const validData = (overrides = {}) => ({
  username: `perfil_${nextId}`,
  fullname: 'Ana María',
  age: 30,
  eventRole: 'attendee',
  gender: genders[0].documentId,
  categories: [categories[0].documentId, categories[1].documentId],
  links: [{ name: 'web', url: 'https://example.com' }],
  avatar: null,
  ...overrides,
});

describe('access', () => {
  it('rejects anonymous requests', async () => {
    expectDenied(await sync({ clerkId: 'user_x' }, null));
    expectDenied(await update('user_x', {}, null));
  });

  it('rejects tokens without the profile permissions', async () => {
    const readOnly = await createApiToken(app, { type: 'read-only' });

    expect((await sync({ clerkId: 'user_x' }, readOnly)).status).toBe(403);
    expect((await update('user_x', {}, readOnly)).status).toBe(403);
  });

  it('requires a clerkId', async () => {
    expect((await sync({})).status).toBe(400);
    expect((await update(undefined, {})).status).toBe(400);
  });
});

describe('POST /api/profile/sync', () => {
  it('returns 404 for an unknown user unless asked to create', async () => {
    expect((await sync({ clerkId: 'user_unknown' })).status).toBe(404);
  });

  it('creates a profile and never exposes email or clerkId', async () => {
    const clerkId = newClerkId();
    const res = await sync({ clerkId, create: true, email: 'Ana.María+test@Example.com' });

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual(
      [
        'age',
        'avatar',
        'categories',
        'documentId',
        'eventRole',
        'fullname',
        'gender',
        'id',
        'links',
        'username',
      ].sort()
    );
    // Derived from the (lowercased) email, accents and symbols replaced.
    expect(res.body.data.username).toBe('ana_maria_test');

    const stored = await findUser(clerkId);

    expect(stored.email).toBe('ana.maría+test@example.com');
    expect(stored.provider).toBe('clerk');
    expect(stored.confirmed).toBe(true);
    expect(stored.role.type).toBe('authenticated');
  });

  it('returns the same profile on later syncs', async () => {
    const { clerkId, profile } = await createProfile();
    const res = await sync({ clerkId });

    expect(res.status).toBe(200);
    expect(res.body.data.documentId).toBe(profile.documentId);
  });

  it('prefers the Clerk username, and adds a suffix when it is taken', async () => {
    const first = await createProfile({ username: 'la_poeta' });
    const second = await createProfile({ username: 'la_poeta' });

    expect(first.profile.username).toBe('la_poeta');
    expect(second.profile.username).toMatch(/^la_poeta_\d{4}$/);
  });

  it('falls back to the name, then to "usuario", without an email', async () => {
    const named = await createProfile({ email: null, name: 'José Pérez' });
    const anonymous = await createProfile({ email: null });

    expect(named.profile.username).toBe('Jose_Perez');
    expect(anonymous.profile.username).toMatch(/^usuario(_\d{4})?$/);
    expect((await findUser(named.clerkId)).email).toBe(`${named.clerkId}@users.clerk.invalid`);
  });

  it('links an existing account with the same email instead of duplicating it', async () => {
    const legacy = await createLocalUser(app, { username: 'pepe', email: 'pepe@example.com' });
    const clerkId = newClerkId();
    const res = await sync({ clerkId, create: true, email: 'Pepe@Example.com' });

    expect(res.body.data.documentId).toBe(legacy.documentId);
    expect(res.body.data.username).toBe('pepe');
    expect(await countUsers(app, { email: 'pepe@example.com' })).toBe(1);
  });

  it('does not take over an account already linked to another Clerk user', async () => {
    const { clerkId } = await createProfile({ email: 'shared@example.com' });
    const other = newClerkId();
    const res = await sync({ clerkId: other, create: true, email: 'shared@example.com' });

    expect(res.status).toBe(200);
    expect((await findUser(clerkId)).clerkId).toBe(clerkId);
    expect(res.body.data.documentId).not.toBe((await findUser(clerkId)).documentId);
  });

  it('creates a single profile when the same new user syncs in parallel', async () => {
    const clerkId = newClerkId();
    const responses = await Promise.all(
      [1, 2, 3].map(() => sync({ clerkId, create: true, email: `${clerkId}@example.com` }))
    );

    expect(new Set(responses.map((res) => res.body.data.documentId)).size).toBe(1);
    expect(await countUsers(app, { clerkId })).toBe(1);
  });
});

describe('PUT /api/profile', () => {
  it('returns 404 for an unknown user', async () => {
    expect((await update('user_unknown', validData())).status).toBe(404);
  });

  it('saves a valid profile', async () => {
    const { clerkId } = await createProfile();
    const res = await update(clerkId, validData({ username: 'ana_maria' }));

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      username: 'ana_maria',
      fullname: 'Ana María',
      age: 30,
      eventRole: 'attendee',
      gender: { documentId: genders[0].documentId, name: 'Femenino' },
      links: [{ name: 'web', url: 'https://example.com' }],
      avatar: null,
    });
    // Categories come back as the published entries (the ids the public API uses).
    expect(res.body.data.categories.map(({ id }) => id).sort()).toEqual(
      [categories[0].id, categories[1].id].sort()
    );
  });

  it('reports every invalid field at once', async () => {
    await createProfile({ username: 'ocupado' });
    const { clerkId } = await createProfile();
    const textFile = await createFile(app, { mime: 'text/plain', ext: '.txt' });
    const res = await update(clerkId, {
      username: 'ocupado',
      fullname: '  ',
      age: 17,
      eventRole: 'admin',
      gender: 'not-a-gender',
      categories: [],
      links: [{ name: 'x', url: 'javascript:alert(1)' }],
      avatar: textFile.id,
    });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.errors).sort()).toEqual(
      ['age', 'avatar', 'categories', 'eventRole', 'fullname', 'gender', 'links', 'username'].sort()
    );
  });

  it.each([
    ['too short', 'ab'],
    ['spaces', 'ana maria'],
    ['accents', 'josé'],
  ])('rejects usernames with %s', async (_, username) => {
    const { clerkId } = await createProfile();
    const res = await update(clerkId, validData({ username }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.errors).toHaveProperty('username');
  });

  it.each(['attendee', 'organizer', 'both'])('saves "%s" as what the user does', async (eventRole) => {
    const { clerkId } = await createProfile();
    const res = await update(clerkId, validData({ eventRole }));

    expect(res.status).toBe(200);
    expect(res.body.data.eventRole).toBe(eventRole);
  });

  it('requires saying whether you go to events, organize them or both', async () => {
    const { profile, clerkId } = await createProfile();

    expect(profile.eventRole).toBeNull();

    const res = await update(clerkId, validData({ eventRole: undefined }));

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.errors)).toEqual(['eventRole']);
  });

  it('treats usernames as taken regardless of case, except your own', async () => {
    await createProfile({ username: 'Mayusculas' });
    const { clerkId, profile } = await createProfile();

    expect((await update(clerkId, validData({ username: 'mayusculas' }))).status).toBe(400);
    expect((await update(clerkId, validData({ username: profile.username }))).status).toBe(200);
  });

  it('rejects categories that do not exist', async () => {
    const { clerkId } = await createProfile();
    const res = await update(clerkId, validData({ categories: ['nope'] }));

    expect(res.body.error.details.errors).toHaveProperty('categories');
  });

  it('allows at most 5 links', async () => {
    const { clerkId } = await createProfile();
    const links = Array.from({ length: 6 }, (_, i) => ({ name: `l${i}`, url: `https://e.com/${i}` }));

    expect((await update(clerkId, validData({ links }))).status).toBe(400);
  });

  it('replaces links instead of accumulating them', async () => {
    const { clerkId } = await createProfile();

    await update(clerkId, validData({ links: [{ name: 'a', url: 'https://a.com' }] }));
    const before = await app.documents('api::link.link').count();
    const res = await update(
      clerkId,
      validData({
        links: [
          { name: 'b', url: 'https://b.com' },
          { name: 'c', url: 'https://c.com' },
        ],
      })
    );

    expect(res.body.data.links.map(({ name }) => name)).toEqual(['b', 'c']);
    expect(await app.documents('api::link.link').count()).toBe(before + 1);
  });

  it('sets and clears the avatar', async () => {
    const { clerkId } = await createProfile();
    const image = await createFile(app);

    const withAvatar = await update(clerkId, validData({ avatar: image.id }));

    expect(withAvatar.status).toBe(200);
    expect(withAvatar.body.data.avatar).toMatchObject({ id: image.id, url: image.url });

    const cleared = await update(clerkId, validData({ avatar: null }));

    expect(cleared.body.data.avatar).toBeNull();
  });

  it('clears the gender when none is given', async () => {
    const { clerkId } = await createProfile();

    await update(clerkId, validData());
    const res = await update(clerkId, validData({ gender: null }));

    expect(res.body.data.gender).toBeNull();
  });
});
