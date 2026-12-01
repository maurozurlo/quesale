'use strict';

/**
 * location-request service
 */

const { createCoreService } = require('@strapi/strapi').factories;

module.exports = createCoreService('api::location-request.location-request');
