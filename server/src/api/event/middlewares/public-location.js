'use strict';

const { EVENT, publicLocation } = require('../location');

/**
 * On the public event routes (GET /api/events and /api/events/:id):
 *
 * - only published events are served, even with `?status=draft`;
 * - each event gets the location fields its visitors may see (see ../location.js):
 *   the address and exact coordinates, or for hidden locations only rough coordinates.
 */
module.exports = (_config, { strapi }) => {
  return async (ctx, next) => {
    ctx.query = { ...ctx.query, status: 'published' };

    await next();

    const data = ctx.body?.data;
    const entries = (Array.isArray(data) ? data : [data]).filter((entry) => Number.isInteger(entry?.id));

    if (!entries.length) return;

    const rows = await strapi.db.query(EVENT).findMany({
      where: { id: { $in: entries.map(({ id }) => id) } },
      select: ['id', 'location', 'latitude', 'longitude', 'hidden_location'],
    });
    const byId = new Map(rows.map((row) => [row.id, row]));

    for (const entry of entries) {
      const row = byId.get(entry.id);

      if (row) Object.assign(entry, publicLocation(row));
    }
  };
};
