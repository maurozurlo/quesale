'use strict';

const { errors } = require('@strapi/utils');

const geocoder = require('../../../utils/geocoder');

const inRange = (value, limit) => Number.isFinite(value) && Math.abs(value) <= limit;

module.exports = {
  /**
   * A barrio or address typed by a visitor → coordinates and a label.
   * Query: ?q=Palermo
   */
  async search(ctx) {
    const q = typeof ctx.query?.q === 'string' ? ctx.query.q.trim() : '';

    if (q.length < 2 || q.length > 200) {
      throw new errors.ValidationError('q must be between 2 and 200 characters');
    }

    const place = await geocoder.geocode(q);

    if (!place) return ctx.notFound('Place not found');

    ctx.body = { data: place };
  },

  /**
   * The visitor's coordinates → the barrio's name.
   * Query: ?lat=-34.58&lng=-58.43
   */
  async reverse(ctx) {
    const lat = Number(ctx.query?.lat);
    const lng = Number(ctx.query?.lng);

    if (!inRange(lat, 90) || !inRange(lng, 180)) {
      throw new errors.ValidationError('lat and lng must be valid coordinates');
    }

    const place = await geocoder.reverse(lat, lng);

    if (!place) return ctx.notFound('Place not found');

    ctx.body = { data: { area: place.area, label: place.label } };
  },
};
