'use strict';

/**
 * Where events are, and who gets to know it.
 *
 * `location` (the address), `latitude` and `longitude` are private attributes, so Strapi's
 * content API never returns them and refuses filters or sorts on them, which would
 * otherwise let anyone guess a hidden address one letter at a time. The public event
 * routes add them back through `publicLocation` (middlewares/public-location.js):
 *
 * - regular events: the address and exact coordinates;
 * - events with `hidden_location`: no address, and coordinates rounded to roughly 1 km,
 *   enough to sort by distance. The barrio stays visible through the public `area` field.
 *
 * Coordinates and barrio are looked up from the address whenever it changes, from the site
 * or the admin panel (`geocodeOnSave`, registered in src/index.js).
 */

const geocoder = require('../../utils/geocoder');

const EVENT = 'api::event.event';

// Two decimals of a degree ≈ 1.1 km north-south and 0.9 km east-west in Buenos Aires.
const APPROXIMATE_DECIMALS = 2;

const round = (value, decimals) => {
  if (value === null || value === undefined) return null;

  const factor = 10 ** decimals;

  return Math.round(Number(value) * factor) / factor;
};

/** The location fields the public API may return for an event row. */
function publicLocation(row) {
  if (row.hidden_location) {
    return {
      location: null,
      latitude: round(row.latitude, APPROXIMATE_DECIMALS),
      longitude: round(row.longitude, APPROXIMATE_DECIMALS),
    };
  }

  return {
    location: row.location ?? null,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
  };
}

const sameValue = (a, b) => (a ?? null) === (b ?? null);
const sameNumber = (a, b) =>
  a === null || a === undefined || b === null || b === undefined
    ? sameValue(a, b)
    : Number(a) === Number(b);

/**
 * Document service middleware: fill in `latitude`, `longitude` and `area` when an event is
 * created or its address changes. Coordinates or a barrio typed by hand in the admin panel
 * are kept. Runs before the database write and its transaction.
 */
function geocodeOnSave(strapi) {
  return async (context, next) => {
    if (context.uid !== EVENT || !['create', 'update'].includes(context.action)) return next();

    const data = context.params?.data;

    if (!data || data.location === undefined) return next();

    const current =
      context.action === 'update' && context.params.documentId
        ? await strapi.documents(EVENT).findOne({
            documentId: context.params.documentId,
            locale: context.params.locale,
            fields: ['location', 'latitude', 'longitude', 'area'],
          })
        : null;

    const location = typeof data.location === 'string' ? data.location.trim() : '';
    const locationChanged = !current || !sameValue(current.location || null, location || null);
    const coordinatesEdited = current
      ? (data.latitude !== undefined && !sameNumber(data.latitude, current.latitude)) ||
        (data.longitude !== undefined && !sameNumber(data.longitude, current.longitude))
      : data.latitude != null || data.longitude != null;
    const areaEdited = current ? data.area !== undefined && !sameValue(data.area, current.area) : data.area != null;

    if (coordinatesEdited) return next();
    // Same address and already on the map: nothing to look up.
    if (!locationChanged && current?.latitude != null) return next();

    const place = location ? await geocoder.geocode(location) : null;

    data.latitude = place?.latitude ?? null;
    data.longitude = place?.longitude ?? null;
    if (!areaEdited && (place || locationChanged)) data.area = place?.area ?? null;

    return next();
  };
}

module.exports = { EVENT, publicLocation, geocodeOnSave };
