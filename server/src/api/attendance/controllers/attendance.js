'use strict';

const { errors } = require('@strapi/utils');

const { requireClerkId } = require('../../../utils/users');

const service = () => strapi.service('api::attendance.attendance');

module.exports = {
  /**
   * What the Clerk user sees and can do on an event: whether they're going, and whether
   * they organize it.
   * Query: ?clerkId=
   */
  async state(ctx) {
    const state = await service().state(requireClerkId(ctx.query?.clerkId), ctx.params.documentId);

    if (!state) return ctx.notFound('Event not found');

    ctx.body = { data: state };
  },

  /**
   * Say you're going to an event, or that you're not going any more.
   * Body: { clerkId, going }
   */
  async update(ctx) {
    const { clerkId, going } = ctx.request.body ?? {};

    requireClerkId(clerkId);
    if (typeof going !== 'boolean') throw new errors.ValidationError('going must be true or false');

    const state = await service().setGoing(clerkId, ctx.params.documentId, going);

    if (!state) return ctx.notFound('Event not found');

    ctx.body = { data: state };
  },
};
