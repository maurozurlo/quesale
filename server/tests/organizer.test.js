const request = require('supertest');

const { setupStrapi, teardownStrapi } = require('./helpers/strapi');
const {
  createApiToken,
  createCategory,
  createFile,
  expectDenied,
  grantPublic,
} = require('./helpers/fixtures');
const { nominatimCalls, stubNominatim } = require('./helpers/nominatim');

const USER = 'plugin::users-permissions.user';
const EVENT = 'api::event.event';

const SAN_TELMO = { latitude: -34.6170412, longitude: -58.3725634, area: 'San Telmo' };
const PALERMO = { latitude: -34.5889321, longitude: -58.4306547, area: 'Palermo' };

let app;
let http;
let token;
let categories;
let fetchSpy;

beforeAll(async () => {
  app = await setupStrapi();
  http = request(app.server.httpServer);
  token = await createApiToken(app);
  categories = [await createCategory(app, 'Música'), await createCategory(app, 'Teatro')];
  // As in the real database, so event pages can show organizers.
  await grantPublic(app, [
    'api::event.event.find',
    'api::event.event.findOne',
    'plugin::users-permissions.user.find',
  ]);
});

afterAll(async () => {
  await teardownStrapi(app);
});

beforeEach(() => {
  fetchSpy = stubNominatim({
    'estados unidos 523': SAN_TELMO,
    'honduras 4900': PALERMO,
    palermo: PALERMO,
  });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

const withToken = (req, auth = token) => (auth ? req.set('Authorization', `Bearer ${auth}`) : req);

const create = (clerkId, data, auth) =>
  withToken(http.post('/api/organizer/events').send({ clerkId, data }), auth);
const update = (clerkId, documentId, data, auth) =>
  withToken(http.put(`/api/organizer/events/${documentId}`).send({ clerkId, data }), auth);
const findOne = (clerkId, documentId, auth) =>
  withToken(http.get(`/api/organizer/events/${documentId}`).query({ clerkId }), auth);

let nextId = 0;

/** A Clerk user with a profile that says what they do. */
async function createUser(eventRole = 'organizer') {
  const clerkId = `user_org_${++nextId}`;
  const res = await withToken(http.post('/api/profile/sync')).send({
    clerkId,
    create: true,
    email: `${clerkId}@example.com`,
  });

  expect(res.status).toBe(200);
  if (eventRole) {
    await app.documents(USER).update({ documentId: res.body.data.documentId, data: { eventRole } });
  }

  return { clerkId, profile: res.body.data };
}

const nextWeek = () => new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

const validEvent = (overrides = {}) => ({
  title: 'Ciclo Eclipse',
  description: '**Bandas** en vivo',
  date: nextWeek(),
  location: 'Estados Unidos 523',
  hidden_location: false,
  price: 1500,
  categories: [categories[0].documentId],
  poster: null,
  ...overrides,
});

describe('access', () => {
  it('rejects anonymous requests', async () => {
    expectDenied(await create('user_x', validEvent(), null));
    expectDenied(await update('user_x', 'abc', validEvent(), null));
    expectDenied(await findOne('user_x', 'abc', null));
  });

  it('rejects tokens without the organizer permissions', async () => {
    const readOnly = await createApiToken(app, { type: 'read-only' });

    expect((await create('user_x', validEvent(), readOnly)).status).toBe(403);
    expect((await update('user_x', 'abc', validEvent(), readOnly)).status).toBe(403);
  });

  it('requires a clerkId', async () => {
    expect((await create(undefined, validEvent())).status).toBe(400);
    expect((await findOne('', 'abc')).status).toBe(400);
  });
});

describe('POST /api/organizer/events', () => {
  it('returns 404 for an unknown user', async () => {
    expect((await create('user_unknown', validEvent())).status).toBe(404);
  });

  it.each([['attendee'], [null]])('does not let a user who is "%s" create events', async (role) => {
    const { clerkId } = await createUser(role);

    expect((await create(clerkId, validEvent())).status).toBe(403);
  });

  it.each(['organizer', 'both'])('creates and publishes an event for an "%s"', async (role) => {
    const { clerkId, profile } = await createUser(role);
    const res = await create(clerkId, validEvent({ title: `Ciclo ${role}` }));

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      slug: `ciclo-${role}`,
      title: `Ciclo ${role}`,
      description: '**Bandas** en vivo',
      location: 'Estados Unidos 523',
      area: 'San Telmo',
      latitude: SAN_TELMO.latitude,
      hidden_location: false,
      price: 1500,
      canceled: false,
      categories: [{ documentId: categories[0].documentId, name: 'Música' }],
    });

    const published = await http.get('/api/events').query({
      'filters[slug][$eq]': res.body.data.slug,
      'populate[organizer][fields][0]': 'username',
    });

    expect(published.body.data[0].organizer.username).toBe(profile.username);
  });

  it('gives every event its own address', async () => {
    const { clerkId } = await createUser();
    const first = await create(clerkId, validEvent({ title: '¡Fiesta en el Galpón!' }));
    const second = await create(clerkId, validEvent({ title: 'Fiesta en el galpón' }));

    expect(first.body.data.slug).toBe('fiesta-en-el-galpon');
    expect(second.body.data.slug).toBe('fiesta-en-el-galpon-2');
  });

  it("doesn't use slugs taken by the site's own pages", async () => {
    const { clerkId } = await createUser();

    expect((await create(clerkId, validEvent({ title: 'Nuevo' }))).body.data.slug).toBe('nuevo-2');
  });

  it('lets one organizer have many events', async () => {
    const { clerkId, profile } = await createUser();

    await create(clerkId, validEvent({ title: 'Uno' }));
    await create(clerkId, validEvent({ title: 'Dos' }));

    const res = await http
      .get('/api/events')
      .query({ 'filters[organizer][username][$eq]': profile.username });

    expect(res.body.data.map(({ title }) => title).sort()).toEqual(['Dos', 'Uno']);
  });

  it('reports every invalid field at once', async () => {
    const { clerkId } = await createUser();
    const textFile = await createFile(app, { mime: 'text/plain', ext: '.txt' });
    const res = await create(clerkId, {
      title: '  ',
      description: 'x'.repeat(10001),
      date: '2001-01-01T00:00:00.000Z',
      location: 'x',
      price: -5,
      categories: ['not-a-category'],
      poster: textFile.id,
    });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.errors).sort()).toEqual(
      ['categories', 'date', 'description', 'location', 'poster', 'price', 'title'].sort()
    );
  });

  it.each([
    ['missing', undefined],
    ['invalid', 'mañana a la noche'],
    ['too far ahead', '2999-01-01T00:00:00.000Z'],
  ])('rejects a %s date', async (_, date) => {
    const { clerkId } = await createUser();
    const res = await create(clerkId, validEvent({ date }));

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.errors)).toEqual(['date']);
  });

  it('treats an empty price as "not specified" and 0 as free', async () => {
    const { clerkId } = await createUser();

    expect((await create(clerkId, validEvent({ price: '' }))).body.data.price).toBeNull();
    expect((await create(clerkId, validEvent({ price: 0 }))).body.data.price).toBe(0);
  });

  it('saves a poster image', async () => {
    const { clerkId } = await createUser();
    const image = await createFile(app);
    const res = await create(clerkId, validEvent({ poster: image.id }));

    expect(res.body.data.poster).toMatchObject({ id: image.id, url: image.url });
  });

  it('keeps a hidden address out of the public API', async () => {
    const { clerkId } = await createUser();
    const res = await create(clerkId, validEvent({ location: 'Honduras 4900', hidden_location: true }));
    const event = (await http.get(`/api/events/${res.body.data.documentId}`)).body.data;

    expect(res.body.data.location).toBe('Honduras 4900');
    expect(event).toMatchObject({ location: null, area: 'Palermo', latitude: -34.59 });
  });
});

describe('GET /api/organizer/events/:documentId', () => {
  it('returns the full event, hidden address included, to its organizer only', async () => {
    const organizer = await createUser();
    const other = await createUser();
    const { documentId } = (
      await create(organizer.clerkId, validEvent({ location: 'Honduras 4900', hidden_location: true }))
    ).body.data;

    const own = await findOne(organizer.clerkId, documentId);

    expect(own.status).toBe(200);
    expect(own.body.data).toMatchObject({ documentId, location: 'Honduras 4900', hidden_location: true });
    expect((await findOne(other.clerkId, documentId)).status).toBe(403);
    expect((await findOne(organizer.clerkId, 'not-an-event')).status).toBe(404);
  });
});

describe('PUT /api/organizer/events/:documentId', () => {
  it('updates and republishes the event, keeping its address', async () => {
    const { clerkId } = await createUser();
    const created = (await create(clerkId, validEvent({ title: 'Primera versión' }))).body.data;
    const res = await update(
      clerkId,
      created.documentId,
      validEvent({ title: 'Segunda versión', location: 'Honduras 4900', canceled: true })
    );

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      slug: created.slug,
      title: 'Segunda versión',
      area: 'Palermo',
      canceled: true,
    });

    const published = (await http.get(`/api/events/${created.documentId}`)).body.data;

    expect(published).toMatchObject({ title: 'Segunda versión', location: 'Honduras 4900', canceled: true });
  });

  it("does not let anyone else edit the event", async () => {
    const organizer = await createUser();
    const other = await createUser();
    const { documentId } = (await create(organizer.clerkId, validEvent())).body.data;

    expect((await update(other.clerkId, documentId, validEvent({ title: 'Hackeado' }))).status).toBe(403);
    expect((await update(organizer.clerkId, 'not-an-event', validEvent())).status).toBe(404);
  });

  it('lets the organizer fix a past event without changing its date', async () => {
    const { clerkId, profile } = await createUser();
    const past = await app.documents(EVENT).create({
      data: {
        title: 'Ya pasó',
        slug: 'ya-paso',
        date: '2023-07-20T00:00:00.000Z',
        location: 'Estados Unidos 523',
        organizer: profile.documentId,
      },
      status: 'published',
    });

    const res = await update(
      clerkId,
      past.documentId,
      validEvent({ title: 'Ya pasó (fotos)', date: '2023-07-20T00:00:00.000Z' })
    );

    expect(res.status).toBe(200);
    expect(
      (await update(clerkId, past.documentId, validEvent({ date: '2023-07-21T00:00:00.000Z' }))).status
    ).toBe(400);
  });
});

describe('GET /api/geo', () => {
  it('finds a barrio or address', async () => {
    const res = await withToken(http.get('/api/geo/search').query({ q: 'Palermo' }));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ ...PALERMO, label: 'Palermo' });
  });

  it('returns 404 when nothing matches, and 400 for an empty search', async () => {
    expect((await withToken(http.get('/api/geo/search').query({ q: 'Atlantis' }))).status).toBe(404);
    expect((await withToken(http.get('/api/geo/search').query({ q: ' ' }))).status).toBe(400);
  });

  it('names the barrio at a point, and caches the answer', async () => {
    const reverse = () =>
      withToken(http.get('/api/geo/reverse').query({ lat: -34.5891, lng: -58.4302 }));

    expect((await reverse()).body.data).toEqual({ area: 'Palermo', label: 'Palermo' });
    await reverse();
    expect(nominatimCalls(fetchSpy)).toHaveLength(1);
  });

  it('rejects invalid coordinates', async () => {
    expect((await withToken(http.get('/api/geo/reverse').query({ lat: 'x', lng: 0 }))).status).toBe(400);
    expect((await withToken(http.get('/api/geo/reverse').query({ lat: 91, lng: 0 }))).status).toBe(400);
  });

  it('is not open to the public', async () => {
    expectDenied(await http.get('/api/geo/search').query({ q: 'Palermo' }));
  });
});
