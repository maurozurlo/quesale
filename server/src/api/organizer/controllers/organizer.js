'use strict';

const { requireClerkId } = require('../../../utils/users');

const service = () => strapi.service('api::organizer.organizer');

module.exports = {
  /**
   * One of the organizer's events, with its full address, for the edit form.
   * Query: ?clerkId=
   */
  async findOne(ctx) {
    const clerkId = requireClerkId(ctx.query?.clerkId);
    const event = await service().findOne(clerkId, ctx.params.documentId);

    if (!event) return ctx.notFound('Event not found');

    ctx.body = { data: event };
  },

  /**
   * Create and publish an event organized by the Clerk user.
   * Body: { clerkId, data: { title, description, date, location, hidden_location, price,
   *         categories, poster } }
   */
  async create(ctx) {
    const { clerkId, data } = ctx.request.body ?? {};
    const event = await service().create(requireClerkId(clerkId), data ?? {});

    if (!event) return ctx.notFound('Profile not found');

    ctx.status = 201;
    ctx.body = { data: event };
  },

  /**
   * Update one of the Clerk user's events (same fields as create, plus `canceled`).
   * Body: { clerkId, data }
   */
  async update(ctx) {
    const { clerkId, data } = ctx.request.body ?? {};
    const event = await service().update(requireClerkId(clerkId), ctx.params.documentId, data ?? {});

    if (!event) return ctx.notFound('Event not found');

    ctx.body = { data: event };
  },

  /**
   * Location requests for one of the Clerk user's hidden-address events.
   * Query: ?clerkId=
   */
  async locationRequests(ctx) {
    const requests = await service().locationRequests(
      requireClerkId(ctx.query?.clerkId),
      ctx.params.documentId,
    );

    if (!requests) return ctx.notFound('Event not found');

    ctx.body = { data: requests };
  },

  /**
   * Approve or turn down a location request for one of the Clerk user's events.
   * Body: { clerkId, status: 'approved' | 'rejected' }
   */
  async reviewLocationRequest(ctx) {
    const { clerkId, status } = ctx.request.body ?? {};
    const request = await service().reviewLocationRequest(
      requireClerkId(clerkId),
      ctx.params.documentId,
      status,
    );

    if (!request) return ctx.notFound('Location request not found');

    ctx.body = { data: request };
  },
};
