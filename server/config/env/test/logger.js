const {
  winston,
  formats: { prettyPrint, levelFilter },
} = require('@strapi/logger');

// Keep test output readable: only errors.
module.exports = {
  transports: [
    new winston.transports.Console({
      level: 'error',
      format: winston.format.combine(levelFilter('error'), prettyPrint({ timestamps: 'HH:mm:ss.SSS' })),
    }),
  ],
};
