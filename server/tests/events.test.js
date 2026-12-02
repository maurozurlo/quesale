const request = require('supertest');

const { setupStrapi, teardownStrapi } = require('./helpers/strapi');
const { grantPublic } = require('./helpers/fixtures');
const { nominatimCalls, stubNominatim } = require('./helpers/nominatim');

const EVENT = 'api::event.event';

const SAN_TELMO = { latitude: -34.6170412, longitude: -58.3725634, area: 'San Telmo' };
const PALERMO = { latitude: -34.5889321, longitude: -58.4306547, area: 'Palermo' };
const ALMAGRO = { latitude: -34.6046123, longitude: -58.4201987, area: 'Almagro' };

// The areas the geocoder searches, in order (src/utils/geocoder.js).
const CABA_VIEWBOX = '-58.54,-34.52,-58.33,-34.71';
const GBA_VIEWBOX = '-58.80,-34.35,-58.15,-34.95';

let app;
let http;
let fetchSpy;

beforeAll(async () => {
  app = await setupStrapi();
  http = request(app.server.httpServer);
  // The real database grants these so the site can list events.
  await grantPublic(app, ['api::event.event.find', 'api::event.event.findOne']);
});

afterAll(async () => {
  await teardownStrapi(app);
});

beforeEach(() => {
  fetchSpy = stubNominatim({
    'estados unidos 523': SAN_TELMO,
    'honduras 4900': PALERMO,
    'medrano 672': ALMAGRO,
    'calle caida': 'error',
  });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

let nextSlug = 0;

const createEvent = (data, status = 'published') =>
  app.documents(EVENT).create({
    data: { title: 'Evento', slug: `evento-${++nextSlug}`, date: '2030-01-01T22:00:00.000Z', ...data },
    status,
  });

/** The stored (draft) row, private fields included. */
const stored = (documentId) =>
  app.db.query(EVENT).findOne({ where: { documentId, publishedAt: { $null: true } } });

describe('geocoding when an event is saved', () => {
  it('looks up the coordinates and barrio of a new address', async () => {
    const event = await createEvent({ location: 'Estados Unidos 523, San Telmo' });

    expect(await stored(event.documentId)).toMatchObject({
      latitude: SAN_TELMO.latitude,
      longitude: SAN_TELMO.longitude,
      area: 'San Telmo',
    });
  });

  it('searches the city first, and leaves out the cross streets', async () => {
    await createEvent({ location: 'Medrano 672 entre Rivadavia y Perón' });

    const urls = nominatimCalls(fetchSpy);

    expect(urls).toHaveLength(1);
    expect(urls[0].searchParams.get('q')).toBe('Medrano 672');
    expect(urls[0].searchParams.get('viewbox')).toBe(CABA_VIEWBOX);
    expect(urls[0].searchParams.get('bounded')).toBe('1');
    expect(urls[0].searchParams.get('countrycodes')).toBe('ar');
  });

  it('then searches Greater Buenos Aires, and never the rest of the country', async () => {
    const event = await createEvent({ location: 'Av. Del congreso 3834' });

    const urls = nominatimCalls(fetchSpy);

    expect(urls.map((url) => url.searchParams.get('viewbox'))).toEqual([CABA_VIEWBOX, GBA_VIEWBOX]);
    expect(urls.every((url) => url.searchParams.get('bounded') === '1')).toBe(true);
    expect(await stored(event.documentId)).toMatchObject({ latitude: null, longitude: null, area: null });
  });

  it('only looks the address up again when it changes', async () => {
    const event = await createEvent({ location: 'Estados Unidos 523' });

    await app.documents(EVENT).update({ documentId: event.documentId, data: { title: 'Otro título' } });
    await app.documents(EVENT).update({
      documentId: event.documentId,
      data: { location: 'Estados Unidos 523', latitude: SAN_TELMO.latitude },
    });
    expect(nominatimCalls(fetchSpy)).toHaveLength(1);

    await app.documents(EVENT).update({ documentId: event.documentId, data: { location: 'Honduras 4900' } });

    expect(await stored(event.documentId)).toMatchObject({ latitude: PALERMO.latitude, area: 'Palermo' });
  });

  it('keeps coordinates and barrio typed by hand in the admin panel', async () => {
    const event = await createEvent({ location: 'Estados Unidos 523' });

    await app.documents(EVENT).update({
      documentId: event.documentId,
      data: { location: 'Honduras 4900', latitude: -34.5, longitude: -58.5, area: 'Mi barrio' },
    });

    expect(await stored(event.documentId)).toMatchObject({
      latitude: -34.5,
      longitude: -58.5,
      area: 'Mi barrio',
    });
  });

  it('still saves the event when the address is not found or Nominatim fails', async () => {
    const notFound = await createEvent({ location: 'Calle Inventada 123' });
    const failed = await createEvent({ location: 'Calle Caida 1' });

    for (const event of [notFound, failed]) {
      expect(await stored(event.documentId)).toMatchObject({ latitude: null, longitude: null, area: null });
    }
  });

  it('clears the old coordinates when the new address is not found', async () => {
    const event = await createEvent({ location: 'Estados Unidos 523' });

    await app.documents(EVENT).update({
      documentId: event.documentId,
      data: { location: 'Calle Inventada 123' },
    });

    expect(await stored(event.documentId)).toMatchObject({ latitude: null, longitude: null, area: null });
  });
});

describe('public event API', () => {
  let visible;
  let hidden;

  beforeAll(async () => {
    fetchSpy = stubNominatim({ 'estados unidos 523': SAN_TELMO, 'honduras 4900': PALERMO });
    visible = await createEvent({ title: 'Ciclo Eclipse', location: 'Estados Unidos 523' });
    hidden = await createEvent({ title: 'Fiesta secreta', location: 'Honduras 4900', hidden_location: true });
    fetchSpy.mockRestore();
  });

  const findBySlug = async (slug, query = {}) => {
    const res = await http.get('/api/events').query({ 'filters[slug][$eq]': slug, ...query });

    expect(res.status).toBe(200);

    return res.body.data[0];
  };

  it('shows the address and exact coordinates of regular events', async () => {
    expect(await findBySlug(visible.slug)).toMatchObject({
      location: 'Estados Unidos 523',
      latitude: SAN_TELMO.latitude,
      longitude: SAN_TELMO.longitude,
      area: 'San Telmo',
    });
  });

  it('shows only the barrio and rough coordinates of hidden-location events', async () => {
    const listed = await findBySlug(hidden.slug);
    const single = (await http.get(`/api/events/${hidden.documentId}`)).body.data;

    for (const event of [listed, single]) {
      expect(event).toMatchObject({
        location: null,
        latitude: -34.59,
        longitude: -58.43,
        area: 'Palermo',
        hidden_location: true,
      });
    }
  });

  it('adds the location fields even when other fields are selected', async () => {
    const event = await findBySlug(hidden.slug, { 'fields[0]': 'title' });

    expect(event).toEqual(
      expect.objectContaining({ title: 'Fiesta secreta', location: null, latitude: -34.59 })
    );
  });

  it.each([
    ['filters[location][$startsWith]', 'H', 'Z'],
    ['filters[$or][0][location][$containsi]', 'honduras', 'zzz'],
    ['filters[latitude][$lt]', '-34.58', '0'],
    ['filters[longitude][$gt]', '-58.44', '0'],
  ])('cannot be used to guess a hidden address with %s', async (filter, matching, other) => {
    const query = (value) =>
      http.get('/api/events').query({ 'filters[slug][$eq]': hidden.slug, [filter]: value });
    const [a, b] = [await query(matching), await query(other)];

    expect(a.status).toBe(b.status);
    expect(a.body).toEqual(b.body);
  });

  it('cannot sort by the private location fields', async () => {
    const res = await http.get('/api/events').query({ sort: 'latitude:asc' });

    expect(res.status).toBe(400);
  });

  it('serves the published version, even when asked for drafts', async () => {
    const event = await createEvent({ title: 'Publicado', location: null });

    await app.documents(EVENT).update({ documentId: event.documentId, data: { title: 'Borrador sin publicar' } });
    const draftOnly = await createEvent({ title: 'Nunca publicado' }, 'draft');

    const res = await http.get('/api/events').query({ status: 'draft', 'pagination[pageSize]': 100 });
    const titles = res.body.data.map(({ title }) => title);

    expect(titles).toContain('Publicado');
    expect(titles).not.toContain('Borrador sin publicar');
    expect(titles).not.toContain('Nunca publicado');
    expect((await http.get(`/api/events/${draftOnly.documentId}`).query({ status: 'draft' })).status).toBe(404);
  });
});
