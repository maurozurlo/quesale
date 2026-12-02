'use strict';

const { errors } = require('@strapi/utils');

const { requireClerkId } = require('../../../utils/users');

const service = () => strapi.service('api::attendance.attendance');

module.exports = {
  /**
   * What the Clerk user sees and can do on an event: whether they're going (and announced
   * it), whether they organize it, their location request, and the address when they may
   * see it.
   * Query: ?clerkId=
   */
  async state(ctx) {
    const state = await service().state(requireClerkId(ctx.query?.clerkId), ctx.params.documentId);

    if (!state) return ctx.notFound('Event not found');

    ctx.body = { data: state };
  },

  /**
   * Say you're going to an event (and whether your name shows in the list), or that you're
   * not going any more.
   * Body: { clerkId, going, announce? }
   */
  async update(ctx) {
    const { clerkId, going, announce } = ctx.request.body ?? {};

    requireClerkId(clerkId);
    if (typeof going !== 'boolean') throw new errors.ValidationError('going must be true or false');
    if (announce !== undefined && typeof announce !== 'boolean') {
      throw new errors.ValidationError('announce must be true or false');
    }

    const state = await service().setGoing(clerkId, ctx.params.documentId, going, announce);

    if (!state) return ctx.notFound('Event not found');

    ctx.body = { data: state };
  },

  /**
   * Ask the organizer of a hidden-address event for the address.
   * Body: { clerkId }
   */
  async requestLocation(ctx) {
    const { clerkId } = ctx.request.body ?? {};
    const state = await service().requestLocation(requireClerkId(clerkId), ctx.params.documentId);

    if (!state) return ctx.notFound('Event not found');

    ctx.body = { data: state };
  },

  /**
   * Take back a pending location request.
   * Query: ?clerkId=
   */
  async withdrawLocationRequest(ctx) {
    const state = await service().withdrawLocationRequest(
      requireClerkId(ctx.query?.clerkId),
      ctx.params.documentId,
    );

    if (!state) return ctx.notFound('Event not found');

    ctx.body = { data: state };
  },
};
