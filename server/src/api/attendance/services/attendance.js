'use strict';

const { errors } = require('@strapi/utils');

const { findUserByClerkId } = require('../../../utils/users');

const EVENT = 'api::event.event';
const LOCATION_REQUEST = 'api::location-request.location-request';

/** Why attendance can't change any more (in Spanish, for the visitor), or null when it can. */
const closedReason = (event, now = Date.now()) => {
  if (event.canceled) return 'Este evento se suspendió';
  if (event.date && new Date(event.date).getTime() < now) return 'Este evento ya pasó';

  return null;
};

const closedError = (event) => {
  const reason = closedReason(event);

  return reason ? new errors.ValidationError('Event is closed', { errors: { event: reason } }) : null;
};

module.exports = ({ strapi }) => {
  /** The published event. The private address fields only leave here for the viewer state. */
  const findEvent = (documentId) =>
    strapi.documents(EVENT).findOne({
      documentId,
      status: 'published',
      fields: ['date', 'canceled', 'hidden_location', 'location', 'latitude', 'longitude'],
      populate: { organizer: { fields: ['username'] } },
    });

  /** `event` is the published row, as the public API serves it. */
  const isParticipant = async (event, user) =>
    (await strapi.db.query(EVENT).count({ where: { id: event.id, participants: { id: user.id } } })) > 0;

  /**
   * Add or remove the user on both the draft and the published row of the event.
   *
   * `participants` lives on the event, which has draft & publish. Going through the
   * document service would mean updating the draft and republishing on every click: that
   * also publishes any unpublished edits made in the admin panel, and recreates the
   * published row. The draft has to carry the participant too, or the next publish (an
   * organizer editing the event on the site, or the admin panel) would drop it.
   *
   * Both operations are idempotent: connecting is an upsert on the join table.
   */
  const setParticipant = (documentId, userId, going) =>
    strapi.db.transaction(async () => {
      const rows = await strapi.db.query(EVENT).findMany({ where: { documentId }, select: ['id'] });
      const change = going ? { connect: [{ id: userId }] } : { disconnect: [{ id: userId }] };

      for (const { id } of rows) {
        await strapi.db.query(EVENT).update({ where: { id }, data: { participants: change } });
      }
    });

  /** The user's request for the event's address, if they made one. */
  const findRequest = (user, documentId) =>
    strapi.documents(LOCATION_REQUEST).findFirst({
      filters: { requester: { id: { $eq: user.id } }, event: { documentId: { $eq: documentId } } },
      fields: ['status'],
    });

  const isOrganizerOf = (event, user) =>
    Boolean(event.organizer) && event.organizer.documentId === user.documentId;

  /**
   * What the user sees and can do on the event. `location` (the exact address) is only
   * included for the organizer and for users whose location request was approved.
   */
  const viewerState = async (user, event) => {
    const [going, request] = await Promise.all([
      isParticipant(event, user),
      findRequest(user, event.documentId),
    ]);
    const isOrganizer = isOrganizerOf(event, user);
    const seesAddress = isOrganizer || request?.status === 'approved';

    return {
      going,
      isOrganizer,
      locationRequest: request ? { documentId: request.documentId, status: request.status } : null,
      location: seesAddress
        ? {
            location: event.location ?? null,
            latitude: event.latitude ?? null,
            longitude: event.longitude ?? null,
          }
        : null,
    };
  };

  const load = (clerkId, documentId) =>
    Promise.all([findUserByClerkId(strapi, clerkId), findEvent(documentId)]);

  return {
    /** The viewer state, or null when the user or the published event doesn't exist. */
    async state(clerkId, documentId) {
      const [user, event] = await load(clerkId, documentId);

      if (!user || !event) return null;

      return viewerState(user, event);
    },

    /**
     * Join or leave the event's participants. Closed once the event has started or was
     * canceled (both ways, so who went stays on record). Organizers don't join their own events.
     */
    async setGoing(clerkId, documentId, going) {
      const [user, event] = await load(clerkId, documentId);

      if (!user || !event) return null;
      if (going && isOrganizerOf(event, user)) {
        throw new errors.ForbiddenError('Organizers do not attend their own events');
      }

      const closed = closedError(event);

      if (closed) throw closed;

      await setParticipant(documentId, user.id, going);

      return viewerState(user, event);
    },

    /**
     * Ask the organizer of a hidden-address event for the address. Asking again returns the
     * existing request, whatever its status: someone who was turned down can't keep asking.
     */
    async requestLocation(clerkId, documentId) {
      const [user, event] = await load(clerkId, documentId);

      if (!user || !event) return null;
      if (isOrganizerOf(event, user)) {
        throw new errors.ForbiddenError('Organizers already know the address');
      }
      if (!event.hidden_location) {
        throw new errors.ValidationError('The address is public', {
          errors: { event: 'La dirección de este evento ya es pública' },
        });
      }

      const closed = closedError(event);

      if (closed) throw closed;

      if (!(await findRequest(user, documentId))) {
        await strapi.documents(LOCATION_REQUEST).create({
          data: { status: 'pending', requester: user.documentId, event: documentId },
        });
      }

      return viewerState(user, event);
    },

    /** Take back a request the organizer hasn't answered yet. */
    async withdrawLocationRequest(clerkId, documentId) {
      const [user, event] = await load(clerkId, documentId);

      if (!user || !event) return null;

      const request = await findRequest(user, documentId);

      if (request && request.status !== 'pending') {
        throw new errors.ValidationError('Only pending requests can be withdrawn', {
          errors: { request: 'El organizador ya respondió tu pedido' },
        });
      }
      if (request) await strapi.documents(LOCATION_REQUEST).delete({ documentId: request.documentId });

      return viewerState(user, event);
    },
  };
};
