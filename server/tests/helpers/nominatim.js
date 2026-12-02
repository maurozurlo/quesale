const geocoder = require('../../src/utils/geocoder');

const NOMINATIM_HOST = 'nominatim.test'; // see env.js

/** A Nominatim jsonv2 result, shaped like the real ones for Buenos Aires. */
const result = ({ latitude, longitude, area, name }) => ({
  lat: String(latitude),
  lon: String(longitude),
  name: name ?? area,
  display_name: [name, area, 'Buenos Aires', 'Argentina'].filter(Boolean).join(', '),
  address: { suburb: area, city: 'Buenos Aires', country_code: 'ar' },
});

/**
 * Stub `fetch` for Nominatim. `places` maps a lowercase piece of a search to the place it
 * finds ({ latitude, longitude, area }); reverse lookups return the closest place. A place
 * set to `'error'` answers 500. Other searches find nothing; other hosts get the real fetch.
 * Returns the spy, whose calls are the requested URLs.
 */
function stubNominatim(places = {}) {
  const realFetch = global.fetch;

  geocoder.clearCache();

  return jest.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));

    if (url.host !== NOMINATIM_HOST) return realFetch(input, init);

    if (url.pathname === '/search') {
      const query = url.searchParams.get('q').toLowerCase();
      const match = Object.entries(places).find(([key]) => query.includes(key));

      if (match?.[1] === 'error') return new Response('Server error', { status: 500 });

      return Response.json(match ? [result(match[1])] : []);
    }

    if (url.pathname === '/reverse') {
      const lat = Number(url.searchParams.get('lat'));
      const lon = Number(url.searchParams.get('lon'));
      const closest = Object.values(places)
        .filter((place) => place !== 'error')
        .sort(
          (a, b) =>
            Math.hypot(a.latitude - lat, a.longitude - lon) - Math.hypot(b.latitude - lat, b.longitude - lon)
        )[0];

      return Response.json(closest ? result(closest) : { error: 'Unable to geocode' });
    }

    return new Response('Not found', { status: 404 });
  });
}

/** The Nominatim URLs a stub was called with. */
const nominatimCalls = (spy) =>
  spy.mock.calls.map(([input]) => new URL(String(input))).filter((url) => url.host === NOMINATIM_HOST);

module.exports = { stubNominatim, nominatimCalls };
