'use strict';

const EVENT = 'api::event.event';

/**
 * On the public event routes (GET /api/events and /api/events/:id), each event gets
 * `goingCount`: everyone going, counted once each. That includes the organizer, who always
 * counts, and people who didn't announce it (`hidden_participants`, a private relation the
 * public API never returns), so the count reveals how many but never who.
 */
module.exports = (_config, { strapi }) => {
  return async (ctx, next) => {
    await next();

    const data = ctx.body?.data;
    const entries = (Array.isArray(data) ? data : [data]).filter((entry) => Number.isInteger(entry?.id));

    if (!entries.length) return;

    const rows = await strapi.db.query(EVENT).findMany({
      where: { id: { $in: entries.map(({ id }) => id) } },
      select: ['id'],
      populate: {
        organizer: { select: ['id'] },
        participants: { select: ['id'] },
        hidden_participants: { select: ['id'] },
      },
    });
    const counts = new Map(
      rows.map((row) => {
        const going = new Set([
          ...(row.organizer ? [row.organizer.id] : []),
          ...row.participants.map(({ id }) => id),
          ...row.hidden_participants.map(({ id }) => id),
        ]);

        return [row.id, going.size];
      }),
    );

    for (const entry of entries) entry.goingCount = counts.get(entry.id) ?? 0;
  };
};
