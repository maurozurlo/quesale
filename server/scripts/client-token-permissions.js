'use strict';

/**
 * What the "Next.js client" API token may do (scripts/create-client-token.js). The tests
 * create their tokens from this same list. Rerun `npm run token:client` after changing it.
 */
module.exports = [
  'api::profile.profile.sync',
  'api::profile.profile.update',
  'api::organizer.organizer.findOne',
  'api::organizer.organizer.create',
  'api::organizer.organizer.update',
  'api::organizer.organizer.locationRequests',
  'api::organizer.organizer.reviewLocationRequest',
  'api::attendance.attendance.state',
  'api::attendance.attendance.update',
  'api::attendance.attendance.requestLocation',
  'api::attendance.attendance.withdrawLocationRequest',
  'api::geo.geo.search',
  'api::geo.geo.reverse',
  'plugin::upload.content-api.upload',
];
