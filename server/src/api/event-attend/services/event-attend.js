'use strict';

/**
 * event-attend service
 */

const { createCoreService } = require('@strapi/strapi').factories;

module.exports = createCoreService('api::event-attend.event-attend');
