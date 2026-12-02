'use strict';

/**
 * event router. The public read routes go through the public-location middleware, which
 * decides how much of each event's address visitors get to see, and the public-attendance
 * middleware, which adds how many people are going.
 */

const { createCoreRouter } = require('@strapi/strapi').factories;

module.exports = createCoreRouter('api::event.event', {
  config: {
    find: { middlewares: ['api::event.public-location', 'api::event.public-attendance'] },
    findOne: { middlewares: ['api::event.public-location', 'api::event.public-attendance'] },
  },
});
