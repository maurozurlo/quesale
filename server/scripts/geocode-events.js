'use strict';

/**
 * Look up coordinates and barrio for events that have an address but aren't on the map yet
 * (events saved before geocoding existed, or saved while Nominatim was unreachable).
 * New and edited events are looked up automatically when saved (src/api/event/location.js).
 *
 *   npm run geocode:events            only events without coordinates
 *   npm run geocode:events -- --all   every event with an address
 *
 * Strapi does not need to be running. Requests go to Nominatim one per second, so this
 * takes about a second per distinct address. Set NOMINATIM_USER_AGENT in .env first.
 */
const { createStrapi, compileStrapi } = require('@strapi/strapi');

const geocoder = require('../src/utils/geocoder');

const EVENT = 'api::event.event';

async function main() {
  const all = process.argv.includes('--all');
  const app = await createStrapi(await compileStrapi()).load();

  try {
    // Draft and published rows of the same event are updated together, without changing
    // what is published.
    const rows = await app.db.query(EVENT).findMany({
      where: {
        location: { $notNull: true, $ne: '' },
        ...(all ? {} : { latitude: { $null: true } }),
      },
      select: ['id', 'title', 'location'],
    });
    const byLocation = new Map();

    for (const row of rows) {
      const key = row.location.trim();

      byLocation.set(key, [...(byLocation.get(key) ?? []), row]);
    }

    let found = 0;

    for (const [location, entries] of byLocation) {
      const place = await geocoder.geocode(location);

      if (!place) {
        console.log(`  ✗ ${entries[0].title}: "${location}" not found`);
        continue;
      }

      found++;
      await app.db.query(EVENT).updateMany({
        where: { id: { $in: entries.map(({ id }) => id) } },
        data: {
          latitude: place.latitude,
          longitude: place.longitude,
          ...(place.area ? { area: place.area } : {}),
        },
      });
      console.log(`  ✓ ${entries[0].title}: ${place.area ?? '(no barrio)'}`);
    }

    console.log(`Geocoded ${found} of ${byLocation.size} address(es).`);
  } finally {
    await app.destroy();
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
