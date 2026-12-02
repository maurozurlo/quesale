const request = require('supertest');

const { setupStrapi, teardownStrapi } = require('./helpers/strapi');
const { createApiToken, createCategory, expectDenied, grantPublic } = require('./helpers/fixtures');
const { stubNominatim } = require('./helpers/nominatim');

const USER = 'plugin::users-permissions.user';
const EVENT = 'api::event.event';

const SAN_TELMO = { latitude: -34.6170412, longitude: -58.3725634, area: 'San Telmo' };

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
  // As in the real database, so event pages can show organizers and participants.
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
  fetchSpy = stubNominatim({ 'estados unidos 523': SAN_TELMO });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

const withToken = (req, auth = token) => (auth ? req.set('Authorization', `Bearer ${auth}`) : req);

const viewer = (clerkId, documentId, auth) =>
  withToken(http.get(`/api/attendance/events/${documentId}`).query({ clerkId }), auth);
const setGoing = (clerkId, documentId, going, { announce, auth } = {}) =>
  withToken(
    http.put(`/api/attendance/events/${documentId}`).send({ clerkId, going, announce }),
    auth,
  );

let nextId = 0;

/** A Clerk user with a Strapi profile. */
async function createUser(eventRole = 'attendee') {
  const clerkId = `user_att_${++nextId}`;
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

/** A published event, created the way the admin panel would. */
const createEvent = (organizer, data = {}) =>
  app.documents(EVENT).create({
    data: {
      title: `Evento ${++nextId}`,
      slug: `evento-${nextId}`,
      date: inDays(7),
      organizer: organizer?.profile.documentId,
      ...data,
    },
    status: 'published',
  });

/** Usernames of the participants, as the public event page gets them. */
async function publicParticipants(documentId) {
  const res = await http
    .get(`/api/events/${documentId}`)
    .query({ populate: { participants: { fields: ['username'] } } });

  expect(res.status).toBe(200);

  return res.body.data.participants.map(({ username }) => username).sort();
}

/** How many people are going, as the public event page gets it. */
async function goingCount(documentId) {
  const res = await http.get(`/api/events/${documentId}`);

  expect(res.status).toBe(200);

  return res.body.data.goingCount;
}

describe('access', () => {
  it('rejects anonymous requests', async () => {
    expectDenied(await viewer('user_x', 'abc', null));
    expectDenied(await setGoing('user_x', 'abc', true, { auth: null }));
  });

  it('rejects tokens without the attendance permissions', async () => {
    const readOnly = await createApiToken(app, { type: 'read-only' });

    expect((await viewer('user_x', 'abc', readOnly)).status).toBe(403);
    expect((await setGoing('user_x', 'abc', true, { auth: readOnly })).status).toBe(403);
  });

  it('requires a clerkId, a boolean `going` and, if sent, a boolean `announce`', async () => {
    const event = await createEvent(null);
    const { clerkId } = await createUser();

    expect((await viewer('', event.documentId)).status).toBe(400);
    expect((await setGoing(undefined, event.documentId, true)).status).toBe(400);
    expect((await setGoing(clerkId, event.documentId, 'yes')).status).toBe(400);
    expect((await setGoing(clerkId, event.documentId, true, { announce: 'yes' })).status).toBe(400);
  });

  it('returns 404 for an unknown user, an unknown event or an unpublished one', async () => {
    const { clerkId } = await createUser();
    const event = await createEvent(null);
    const draft = await app.documents(EVENT).create({ data: { title: 'Borrador', slug: 'borrador' } });

    expect((await setGoing('user_unknown', event.documentId, true)).status).toBe(404);
    expect((await viewer(clerkId, 'nope')).status).toBe(404);
    expect((await setGoing(clerkId, draft.documentId, true)).status).toBe(404);
  });
});

describe('PUT /api/attendance/events/:documentId', () => {
  it("counts a new attendee without showing their name, idempotently", async () => {
    const organizer = await createUser('organizer');
    const { clerkId } = await createUser();
    const event = await createEvent(organizer);

    expect((await viewer(clerkId, event.documentId)).body.data).toEqual({
      going: false,
      announced: false,
      isOrganizer: false,
      locationRequest: null,
      location: null,
    });
    // The organizer always counts.
    expect(await goingCount(event.documentId)).toBe(1);

    for (let i = 0; i < 2; i++) {
      const res = await setGoing(clerkId, event.documentId, true);

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ going: true, announced: false, isOrganizer: false });
    }

    expect(await publicParticipants(event.documentId)).toEqual([]);
    expect(await goingCount(event.documentId)).toBe(2);

    for (let i = 0; i < 2; i++) {
      const res = await setGoing(clerkId, event.documentId, false);

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ going: false, announced: false });
    }

    expect(await goingCount(event.documentId)).toBe(1);
  });

  it('shows the name only when the user announces it, and can take it back', async () => {
    const { clerkId, profile } = await createUser();
    const event = await createEvent(null);

    await setGoing(clerkId, event.documentId, true);

    const announced = await setGoing(clerkId, event.documentId, true, { announce: true });

    expect(announced.body.data).toMatchObject({ going: true, announced: true });
    expect(await publicParticipants(event.documentId)).toEqual([profile.username]);
    expect(await goingCount(event.documentId)).toBe(1);

    // `going` again without `announce` keeps the choice.
    await setGoing(clerkId, event.documentId, true);
    expect(await publicParticipants(event.documentId)).toEqual([profile.username]);

    const hidden = await setGoing(clerkId, event.documentId, true, { announce: false });

    expect(hidden.body.data).toMatchObject({ going: true, announced: false });
    expect(await publicParticipants(event.documentId)).toEqual([]);
    expect(await goingCount(event.documentId)).toBe(1);

    await setGoing(clerkId, event.documentId, true, { announce: true });
    await setGoing(clerkId, event.documentId, false);
    expect(await publicParticipants(event.documentId)).toEqual([]);
    expect(await goingCount(event.documentId)).toBe(0);
  });

  it('never reveals who goes without announcing it', async () => {
    const { clerkId, profile } = await createUser();
    const event = await createEvent(null);

    await setGoing(clerkId, event.documentId, true);

    const populated = await http
      .get(`/api/events/${event.documentId}`)
      .query({ populate: { hidden_participants: { fields: ['username'] } } });

    expect(populated.status === 400 || populated.body.data.hidden_participants === undefined).toBe(true);
    expect((await http.get(`/api/events/${event.documentId}`).query({ populate: '*' })).body.data)
      .not.toHaveProperty('hidden_participants');

    const filterBy = (username) =>
      http.get('/api/events').query({
        'filters[slug][$eq]': event.slug,
        'filters[hidden_participants][username][$eq]': username,
      });
    const [matching, other] = [await filterBy(profile.username), await filterBy('nadie')];

    expect(matching.status).toBe(other.status);
    expect(matching.body).toEqual(other.body);

    // Their public profile doesn't list the event either.
    const listed = await http.get('/api/events').query({
      filters: { participants: { username: { $eq: profile.username } } },
    });

    expect(listed.body.data).toEqual([]);
  });

  it('counts everyone once, organizer included, on lists too', async () => {
    const organizer = await createUser('organizer');
    const ana = await createUser();
    const beto = await createUser();
    const event = await createEvent(organizer);

    // Old data: the organizer was also added as a participant.
    await app.db.query(EVENT).update({
      where: { id: event.id },
      data: { participants: { connect: [{ id: organizer.profile.id }] } },
    });
    await setGoing(ana.clerkId, event.documentId, true, { announce: true });
    await setGoing(beto.clerkId, event.documentId, true);

    const res = await http.get('/api/events').query({ 'filters[slug][$eq]': event.slug });

    expect(res.body.data[0].goingCount).toBe(3);
  });

  it('lets one user go to several events, with several participants each', async () => {
    const ana = await createUser();
    const beto = await createUser();
    const first = await createEvent(null);
    const second = await createEvent(null);
    const announce = { announce: true };

    await setGoing(ana.clerkId, first.documentId, true, announce);
    await setGoing(ana.clerkId, second.documentId, true, announce);
    await setGoing(beto.clerkId, first.documentId, true, announce);

    expect(await publicParticipants(first.documentId)).toEqual(
      [ana.profile.username, beto.profile.username].sort(),
    );
    expect(await publicParticipants(second.documentId)).toEqual([ana.profile.username]);

    // The user page lists the events someone goes to by filtering on participants.
    const res = await http.get('/api/events').query({
      filters: { participants: { username: { $eq: ana.profile.username } } },
      fields: ['slug'],
    });

    expect(res.body.data.map(({ slug }) => slug).sort()).toEqual([first.slug, second.slug].sort());
  });

  it('keeps participants when the organizer edits the event on the site', async () => {
    const organizer = await createUser('organizer');
    const { clerkId, profile } = await createUser();
    const created = await withToken(http.post('/api/organizer/events')).send({
      clerkId: organizer.clerkId,
      data: {
        title: 'Ciclo Eclipse',
        date: inDays(7),
        location: 'Estados Unidos 523',
        categories: [category.documentId],
      },
    });

    expect(created.status).toBe(201);

    const { documentId } = created.body.data;
    const quiet = await createUser();

    await setGoing(clerkId, documentId, true, { announce: true });
    await setGoing(quiet.clerkId, documentId, true);

    const edited = await withToken(http.put(`/api/organizer/events/${documentId}`)).send({
      clerkId: organizer.clerkId,
      data: {
        title: 'Ciclo Eclipse II',
        date: created.body.data.date,
        location: 'Estados Unidos 523',
        categories: [category.documentId],
      },
    });

    expect(edited.status).toBe(200);
    expect(await publicParticipants(documentId)).toEqual([profile.username]);
    expect(await goingCount(documentId)).toBe(3);
  });

  it('keeps participants when the event is edited and published in the admin panel', async () => {
    const { clerkId, profile } = await createUser();
    const quiet = await createUser();
    const event = await createEvent(null);

    await setGoing(clerkId, event.documentId, true, { announce: true });
    await setGoing(quiet.clerkId, event.documentId, true);
    await app.documents(EVENT).update({ documentId: event.documentId, data: { title: 'Nuevo título' } });
    await app.documents(EVENT).publish({ documentId: event.documentId });

    const res = await http.get(`/api/events/${event.documentId}`);

    expect(res.body.data.title).toBe('Nuevo título');
    expect(await publicParticipants(event.documentId)).toEqual([profile.username]);
    expect(res.body.data.goingCount).toBe(2);
  });

  it('does not publish unpublished admin edits', async () => {
    const { clerkId } = await createUser();
    const event = await createEvent(null, { title: 'Publicado' });

    await app.documents(EVENT).update({ documentId: event.documentId, data: { title: 'Sin publicar' } });
    await setGoing(clerkId, event.documentId, true);

    expect((await http.get(`/api/events/${event.documentId}`)).body.data.title).toBe('Publicado');
  });

  it('always counts organizers as going (and announced) to their own event', async () => {
    const organizer = await createUser('organizer');
    const event = await createEvent(organizer);

    expect((await viewer(organizer.clerkId, event.documentId)).body.data).toMatchObject({
      going: true,
      announced: true,
      isOrganizer: true,
    });
    expect((await setGoing(organizer.clerkId, event.documentId, true)).status).toBe(403);
    expect((await setGoing(organizer.clerkId, event.documentId, false)).status).toBe(403);
    expect(await publicParticipants(event.documentId)).toEqual([]);
    expect(await goingCount(event.documentId)).toBe(1);
  });

  it.each([
    ['ya pasó', { date: inDays(-1) }, 'Este evento ya pasó'],
    ['se suspendió', { canceled: true }, 'Este evento se suspendió'],
  ])('freezes attendance once the event %s', async (_, data, message) => {
    const { clerkId, profile } = await createUser();
    const event = await createEvent(null, data);

    // Someone who said they'd go before (set directly, as the endpoint now refuses).
    await app.db.query(EVENT).update({
      where: { id: event.id },
      data: { participants: { connect: [{ id: profile.id }] } },
    });

    for (const going of [true, false]) {
      const res = await setGoing(clerkId, event.documentId, going);

      expect(res.status).toBe(400);
      expect(res.body.error.details.errors).toEqual({ event: message });
    }

    expect(await publicParticipants(event.documentId)).toEqual([profile.username]);
  });
});
