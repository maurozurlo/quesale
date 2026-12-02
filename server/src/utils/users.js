'use strict';

const { errors } = require('@strapi/utils');

const USER = 'plugin::users-permissions.user';

/**
 * The token-only endpoints (organizer, attendance) trust the `clerkId` the Next.js server
 * sends them. Throws a 400 when it's missing.
 */
const requireClerkId = (clerkId) => {
  if (typeof clerkId !== 'string' || !clerkId) {
    throw new errors.ValidationError('clerkId is required');
  }

  return clerkId;
};

/** The Strapi profile linked to a Clerk user, or null. */
const findUserByClerkId = (strapi, clerkId, fields = ['username', 'eventRole']) =>
  strapi.documents(USER).findFirst({ filters: { clerkId: { $eq: clerkId } }, fields });

module.exports = { USER, requireClerkId, findUserByClerkId };
