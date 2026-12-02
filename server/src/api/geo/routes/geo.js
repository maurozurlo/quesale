'use strict';

/**
 * Place lookups for the Next.js client ("¿Dónde estás?"), through the same rate-limited,
 * cached Nominatim client the events use (src/utils/geocoder.js). Token-only.
 */
module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/geo/search',
      handler: 'geo.search',
    },
    {
      method: 'GET',
      path: '/geo/reverse',
      handler: 'geo.reverse',
    },
  ],
};
