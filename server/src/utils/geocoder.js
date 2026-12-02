'use strict';

/**
 * Address lookups with OpenStreetMap's Nominatim (https://nominatim.org).
 *
 * The public instance's usage policy (https://operations.osmfoundation.org/policies/nominatim/)
 * asks for at most one request per second, a User-Agent that identifies the app, and cached
 * results. So requests here go out one at a time, results are kept in memory, and every
 * failure (timeout, rate limit, no match) resolves to null instead of throwing: a missing
 * pin on the map must never block saving an event.
 *
 * Environment:
 *   NOMINATIM_URL                 another Nominatim instance (default: the public one)
 *   NOMINATIM_USER_AGENT          identifies this app to Nominatim
 *   NOMINATIM_EMAIL               optional contact address, sent as `email` (policy recommends it)
 *   NOMINATIM_MIN_INTERVAL_MS     spacing between requests (default 1100; tests use 0)
 */

const DEFAULT_URL = 'https://nominatim.openstreetmap.org';
const DEFAULT_USER_AGENT = 'quesale-server/0.1';
const DEFAULT_MIN_INTERVAL_MS = 1100;
const TIMEOUT_MS = 8000;
// Past this many queued milliseconds a lookup gives up instead of waiting in line.
const MAX_QUEUE_MS = 10000;
const CACHE_LIMIT = 500;
const MAX_QUERY_LENGTH = 200;

/**
 * Where searches look, in order. The city first: "Medrano 672" is also an address in
 * Banfield, and Nominatim ranks by importance, not by distance. Then Greater Buenos Aires.
 * Nothing beyond: this is a site for CABA, and an address that only matches in another
 * province ("Av. del Congreso 3834" → Jujuy) is a typo or another street, so no pin
 * beats a wrong one.
 */
const SEARCH_AREAS = [
  '-58.54,-34.52,-58.33,-34.71', // Ciudad Autónoma de Buenos Aires
  '-58.80,-34.35,-58.15,-34.95', // Greater Buenos Aires
];

// Most specific first. In CABA, OSM keeps the barrio (San Telmo, Palermo…) in `suburb`.
const AREA_KEYS = ['suburb', 'neighbourhood', 'quarter', 'city_district', 'town', 'village', 'city'];

const cache = new Map();
let nextSlot = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const env = (key, fallback) => {
  const value = process.env[key];

  return value === undefined || value === '' ? fallback : value;
};

/**
 * Wait for our turn so requests stay at least NOMINATIM_MIN_INTERVAL_MS apart.
 * Resolves to false, without taking a turn, when the line is too long.
 */
async function takeSlot() {
  const interval = Number(env('NOMINATIM_MIN_INTERVAL_MS', DEFAULT_MIN_INTERVAL_MS));
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);

  if (wait > MAX_QUEUE_MS) return false;

  nextSlot = Math.max(now, nextSlot) + interval;
  if (wait) await sleep(wait);

  return true;
}

function remember(key, value) {
  cache.set(key, value);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);

  return value;
}

/**
 * "Av. del Congreso 3834 entre Estomba y Naón" → "Av. del Congreso 3834".
 * Nominatim matches street + number; the cross streets only confuse it.
 */
function cleanAddress(address) {
  return String(address ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s+entre\s+.*$/i, '')
    .replace(/\s+esq(\.|uina)?\s+.*$/i, '')
    .trim()
    .slice(0, MAX_QUERY_LENGTH);
}

const areaOf = (address = {}) => AREA_KEYS.map((key) => address[key]).find(Boolean) ?? null;

async function request(path, params) {
  const url = new URL(path, env('NOMINATIM_URL', DEFAULT_URL));
  const email = env('NOMINATIM_EMAIL');

  for (const [key, value] of Object.entries({
    format: 'jsonv2',
    addressdetails: '1',
    'accept-language': 'es',
    ...params,
    ...(email ? { email } : {}),
  })) {
    url.searchParams.set(key, value);
  }

  if (!(await takeSlot())) {
    globalThis.strapi?.log.warn(`[geocoder] Too many lookups queued, skipping ${path}`);

    return undefined;
  }

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': env('NOMINATIM_USER_AGENT', DEFAULT_USER_AGENT) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      globalThis.strapi?.log.warn(`[geocoder] Nominatim answered ${res.status} for ${path}`);

      return undefined;
    }

    return await res.json();
  } catch (error) {
    globalThis.strapi?.log.warn(`[geocoder] Nominatim request failed: ${error.message}`);

    return undefined;
  }
}

const toPlace = (result) => {
  const latitude = Number(result?.lat);
  const longitude = Number(result?.lon);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const area = areaOf(result.address);

  return {
    latitude,
    longitude,
    area,
    label: area ?? result.name ?? String(result.display_name ?? '').split(',')[0] ?? null,
  };
};

/**
 * Coordinates and barrio for an address or place name in the city, or else in Greater
 * Buenos Aires (see SEARCH_AREAS). Resolves to null when nothing matches there or
 * Nominatim can't be reached.
 */
async function geocode(address) {
  const query = cleanAddress(address);

  if (query.length < 2) return null;

  const key = `search:${query.toLowerCase()}`;

  if (cache.has(key)) return cache.get(key);

  let results = [];

  for (const viewbox of SEARCH_AREAS) {
    results = await request('/search', { q: query, limit: '1', countrycodes: 'ar', viewbox, bounded: '1' });

    if (results === undefined) return null; // network trouble: don't cache, try again next time
    if (results.length) break;
  }

  return remember(key, toPlace(results[0]));
}

/** The barrio (and a label for it) at a point. Resolves to null when unknown. */
async function reverse(latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const key = `reverse:${lat.toFixed(4)},${lon.toFixed(4)}`;

  if (cache.has(key)) return cache.get(key);

  // zoom 14 = suburb level: we only want the barrio, not the street address.
  const result = await request('/reverse', { lat: String(lat), lon: String(lon), zoom: '14' });

  if (result === undefined) return null;

  return remember(key, result?.error ? null : toPlace(result));
}

function clearCache() {
  cache.clear();
  nextSlot = 0;
}

module.exports = { geocode, reverse, cleanAddress, clearCache };
