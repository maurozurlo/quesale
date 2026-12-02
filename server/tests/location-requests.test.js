const request = require('supertest');

const { setupStrapi, teardownStrapi } = require('./helpers/strapi');
const { createApiToken, createCategory, expectDenied, grantPublic } = require('./helpers/fixtures');
const { stubNominatim } = require('./helpers/nominatim');

const USER = 'plugin::users-permissions.user';
const EVENT = 'api::event.event';

const SAN_TELMO = { latitude: -34.6170412, longitude: -58.3725634, area: 'San Telmo' };
const PALERMO = { latitude: -34.5889321, longitude: -58.4306547, area: 'Palermo' };

let app;
let http;
let token;
let category;
let fetchSpy;

beforeAll(async () => {
  app = await setupStrapi();
  http = request(app.server.httpServer);
  token = await createApiToken(app);
  category = await createCategory(app, 'Música');
  // As in the real database, so the site can show events and their organizers.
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
  fetchSpy = stubNominatim({ 'estados unidos 523': SAN_TELMO, 'honduras 4900': PALERMO });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

const withToken = (req, auth = token) => (auth ? req.set('Authorization', `Bearer ${auth}`) : req);

const viewer = (clerkId, documentId) =>
  withToken(http.get(`/api/attendance/events/${documentId}`).query({ clerkId }));
const ask = (clerkId, documentId, auth) =>
  withToken(http.post(`/api/attendance/events/${documentId}/location-request`).send({ clerkId }), auth);
const withdraw = (clerkId, documentId, auth) =>
  withToken(http.delete(`/api/attendance/events/${documentId}/location-request`).query({ clerkId }), auth);
const list = (clerkId, documentId, auth) =>
  withToken(http.get(`/api/organizer/events/${documentId}/location-requests`).query({ clerkId }), auth);
const review = (clerkId, requestId, status, auth) =>
  withToken(http.put(`/api/organizer/location-requests/${requestId}`).send({ clerkId, status }), auth);

let nextId = 0;

/** A Clerk user with a Strapi profile. */
async function createUser(eventRole = 'attendee') {
  const clerkId = `user_loc_${++nextId}`;
  const res = await withToken(http.post('/api/profile/sync')).send({
    clerkId,
    create: true,
    email: `${clerkId}@example.com`,
  });

  expect(res.status).toBe(200);
  await app.documents(USER).update({ documentId: res.body.data.documentId, data: { eventRole } });

  return { clerkId, profile: res.body.data };
}

const inDays = (days) => new Date(Date.now() + days * 24 * 3600 * 1000).toISOString();

const eventData = (overrides = {}) => ({
  title: `Fiesta ${++nextId}`,
  date: inDays(7),
  location: 'Estados Unidos 523',
  hidden_location: true,
  categories: [category.documentId],
  ...overrides,
});

/** An event created on the site by an organizer, hidden address by default. */
async function createEvent(organizer, overrides) {
  const res = await withToken(http.post('/api/organizer/events')).send({
    clerkId: organizer.clerkId,
    data: eventData(overrides),
  });

  expect(res.status).toBe(201);

  return res.body.data;
}

/** An organizer, their hidden-address event, and a visitor. */
async function setup(overrides) {
  const organizer = await createUser('organizer');
  const visitor = await createUser();
  const event = await createEvent(organizer, overrides);

  return { organizer, visitor, event };
}

const EXACT = { location: 'Estados Unidos 523', latitude: SAN_TELMO.latitude, longitude: SAN_TELMO.longitude };

describe('access', () => {
  it('rejects anonymous requests', async () => {
    expectDenied(await ask('user_x', 'abc', null));
    expectDenied(await withdraw('user_x', 'abc', null));
    expectDenied(await list('user_x', 'abc', null));
    expectDenied(await review('user_x', 'abc', 'approved', null));
  });

  it('rejects read-only tokens, so they cannot list who asked or see addresses', async () => {
    const readOnly = await createApiToken(app, { type: 'read-only' });

    expect((await ask('user_x', 'abc', readOnly)).status).toBe(403);
    expect((await withdraw('user_x', 'abc', readOnly)).status).toBe(403);
    expect((await list('user_x', 'abc', readOnly)).status).toBe(403);
    expect((await review('user_x', 'abc', 'approved', readOnly)).status).toBe(403);
    expect(
      (await withToken(http.get('/api/attendance/events/abc').query({ clerkId: 'x' }), readOnly)).status,
    ).toBe(403);
  });

  it('requires a clerkId', async () => {
    expect((await ask(undefined, 'abc')).status).toBe(400);
    expect((await withdraw('', 'abc')).status).toBe(400);
    expect((await list('', 'abc')).status).toBe(400);
    expect((await review(undefined, 'abc', 'approved')).status).toBe(400);
  });

  it('has no public location-request routes', async () => {
    const res = await http.get('/api/location-requests');

    expect([401, 403, 404]).toContain(res.status);
  });
});

describe('asking for the address', () => {
  it('goes from pending to approved, and only then shows the exact address', async () => {
    const { organizer, visitor, event } = await setup();

    const asked = await ask(visitor.clerkId, event.documentId);

    expect(asked.status).toBe(200);
    expect(asked.body.data).toMatchObject({
      locationRequest: { status: 'pending' },
      location: null,
    });

    const listed = await list(organizer.clerkId, event.documentId);

    expect(listed.status).toBe(200);
    expect(listed.body.data).toEqual([
      {
        documentId: asked.body.data.locationRequest.documentId,
        status: 'pending',
        createdAt: expect.any(String),
        requester: { username: visitor.profile.username, avatar: null },
      },
    ]);

    const approved = await review(organizer.clerkId, listed.body.data[0].documentId, 'approved');

    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('approved');

    const state = (await viewer(visitor.clerkId, event.documentId)).body.data;

    expect(state.locationRequest.status).toBe('approved');
    expect(state.location).toEqual(EXACT);

    // Everyone else still gets the hidden version.
    const publicEvent = (await http.get(`/api/events/${event.documentId}`)).body.data;

    expect(publicEvent.location).toBeNull();
    expect(publicEvent.latitude).toBe(-34.62);
    expect((await viewer((await createUser()).clerkId, event.documentId)).body.data.location).toBeNull();
  });

  it('shows the organizer their own address', async () => {
    const { organizer, event } = await setup();

    expect((await viewer(organizer.clerkId, event.documentId)).body.data).toMatchObject({
      isOrganizer: true,
      locationRequest: null,
      location: EXACT,
    });
  });

  it('hides the address again when the organizer changes their mind', async () => {
    const { organizer, visitor, event } = await setup();
    const { documentId } = (await ask(visitor.clerkId, event.documentId)).body.data.locationRequest;

    await review(organizer.clerkId, documentId, 'approved');
    await review(organizer.clerkId, documentId, 'rejected');

    expect((await viewer(visitor.clerkId, event.documentId)).body.data).toMatchObject({
      locationRequest: { status: 'rejected' },
      location: null,
    });
  });

  it('does not let a turned-down user ask again', async () => {
    const { organizer, visitor, event } = await setup();
    const { documentId } = (await ask(visitor.clerkId, event.documentId)).body.data.locationRequest;

    await review(organizer.clerkId, documentId, 'rejected');

    const again = await ask(visitor.clerkId, event.documentId);

    expect(again.status).toBe(200);
    expect(again.body.data.locationRequest).toEqual({ documentId, status: 'rejected' });
    expect((await list(organizer.clerkId, event.documentId)).body.data).toHaveLength(1);
  });

  it('keeps one request per user and lists pending ones first', async () => {
    const { organizer, visitor, event } = await setup();
    const other = await createUser();

    await ask(visitor.clerkId, event.documentId);
    await ask(visitor.clerkId, event.documentId);
    await ask(other.clerkId, event.documentId);

    const first = (await list(organizer.clerkId, event.documentId)).body.data;

    expect(first.map((r) => r.requester.username)).toEqual([
      visitor.profile.username,
      other.profile.username,
    ]);

    await review(organizer.clerkId, first[0].documentId, 'approved');

    const after = (await list(organizer.clerkId, event.documentId)).body.data;

    expect(after.map((r) => [r.requester.username, r.status])).toEqual([
      [other.profile.username, 'pending'],
      [visitor.profile.username, 'approved'],
    ]);
  });

  it('survives the organizer editing the event, and shows the new address', async () => {
    const { organizer, visitor, event } = await setup();
    const { documentId } = (await ask(visitor.clerkId, event.documentId)).body.data.locationRequest;

    await review(organizer.clerkId, documentId, 'approved');

    const edited = await withToken(http.put(`/api/organizer/events/${event.documentId}`)).send({
      clerkId: organizer.clerkId,
      data: eventData({ title: event.title, date: event.date, location: 'Honduras 4900' }),
    });

    expect(edited.status).toBe(200);
    expect((await list(organizer.clerkId, event.documentId)).body.data).toEqual([
      expect.objectContaining({ documentId, status: 'approved' }),
    ]);
    expect((await viewer(visitor.clerkId, event.documentId)).body.data.location).toEqual({
      location: 'Honduras 4900',
      latitude: PALERMO.latitude,
      longitude: PALERMO.longitude,
    });
  });

  it('survives the event being published from the admin panel', async () => {
    const { organizer, visitor, event } = await setup();

    await ask(visitor.clerkId, event.documentId);
    await app.documents(EVENT).update({ documentId: event.documentId, data: { title: 'Otra' } });
    await app.documents(EVENT).publish({ documentId: event.documentId });

    expect((await list(organizer.clerkId, event.documentId)).body.data).toHaveLength(1);
    expect((await viewer(visitor.clerkId, event.documentId)).body.data.locationRequest.status).toBe(
      'pending',
    );
  });

  it('is only for hidden-address events that are still open', async () => {
    const organizer = await createUser('organizer');
    const visitor = await createUser();
    const open = await createEvent(organizer, { hidden_location: false });

    const res = await ask(visitor.clerkId, open.documentId);

    expect(res.status).toBe(400);
    expect(res.body.error.details.errors).toEqual({ event: 'La dirección de este evento ya es pública' });

    const canceled = await createEvent(organizer);

    await withToken(http.put(`/api/organizer/events/${canceled.documentId}`)).send({
      clerkId: organizer.clerkId,
      data: eventData({ title: canceled.title, date: canceled.date, canceled: true }),
    });
    expect((await ask(visitor.clerkId, canceled.documentId)).body.error.details.errors).toEqual({
      event: 'Este evento se suspendió',
    });

    expect((await ask(organizer.clerkId, open.documentId)).status).toBe(403);
    expect((await ask(visitor.clerkId, 'nope')).status).toBe(404);
  });

  it('lets users withdraw a pending request, but not an answered one', async () => {
    const { organizer, visitor, event } = await setup();

    await ask(visitor.clerkId, event.documentId);

    const withdrawn = await withdraw(visitor.clerkId, event.documentId);

    expect(withdrawn.status).toBe(200);
    expect(withdrawn.body.data.locationRequest).toBeNull();
    expect((await list(organizer.clerkId, event.documentId)).body.data).toEqual([]);
    // Nothing to withdraw: still fine.
    expect((await withdraw(visitor.clerkId, event.documentId)).status).toBe(200);

    const { documentId } = (await ask(visitor.clerkId, event.documentId)).body.data.locationRequest;

    await review(organizer.clerkId, documentId, 'approved');

    const res = await withdraw(visitor.clerkId, event.documentId);

    expect(res.status).toBe(400);
    expect(res.body.error.details.errors).toEqual({ request: 'El organizador ya respondió tu pedido' });
  });
});

describe('reviewing requests', () => {
  it("only lets the event's organizer list and answer them", async () => {
    const { visitor, event } = await setup();
    const otherOrganizer = await createUser('organizer');
    const { documentId } = (await ask(visitor.clerkId, event.documentId)).body.data.locationRequest;

    expect((await list(otherOrganizer.clerkId, event.documentId)).status).toBe(403);
    expect((await review(otherOrganizer.clerkId, documentId, 'approved')).status).toBe(403);
    expect((await review(visitor.clerkId, documentId, 'approved')).status).toBe(403);
    expect((await viewer(visitor.clerkId, event.documentId)).body.data.location).toBeNull();
  });

  it('validates the answer and the request', async () => {
    const { organizer, visitor, event } = await setup();
    const { documentId } = (await ask(visitor.clerkId, event.documentId)).body.data.locationRequest;

    const invalid = await review(organizer.clerkId, documentId, 'pending');

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.errors).toEqual({ status: 'Opción inválida' });
    expect((await review(organizer.clerkId, 'nope', 'approved')).status).toBe(404);
    expect((await list(organizer.clerkId, 'nope')).status).toBe(404);
  });
});
