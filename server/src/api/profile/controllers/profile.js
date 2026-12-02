'use strict';

const { errors } = require('@strapi/utils');

const service = () => strapi.service('api::profile.profile');

module.exports = {
  /**
   * Find the profile for a Clerk user. With `create: true`, link an existing account with
   * the same (verified) email or create a new profile when there is none.
   * Body: { clerkId, create?, email?, username?, name? }
   */
  async sync(ctx) {
    const { clerkId, create, email, username, name } = ctx.request.body ?? {};

    if (typeof clerkId !== 'string' || !clerkId) {
      throw new errors.ValidationError('clerkId is required');
    }

    const profile = await service().sync({ clerkId, create: create === true, email, username, name });

    if (!profile) {
      return ctx.notFound('Profile not found');
    }

    ctx.body = { data: profile };
  },

  /**
   * Update the profile of a Clerk user.
   * Body: { clerkId, data: { username, fullname, age, eventRole, gender, categories, links, avatar } }
   */
  async update(ctx) {
    const { clerkId, data } = ctx.request.body ?? {};

    if (typeof clerkId !== 'string' || !clerkId) {
      throw new errors.ValidationError('clerkId is required');
    }

    const profile = await service().update(clerkId, data ?? {});

    if (!profile) {
      return ctx.notFound('Profile not found');
    }

    ctx.body = { data: profile };
  },
};
