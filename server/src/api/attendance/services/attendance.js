'use strict';

const { errors } = require('@strapi/utils');

const { findUserByClerkId } = require('../../../utils/users');

const EVENT = 'api::event.event';

/** Why attendance can't change any more (in Spanish, for the visitor), or null when it can. */
const closedReason = (event, now = Date.now()) => {
  if (event.canceled) return 'Este evento se suspendió';
  if (event.date && new Date(event.date).getTime() < now) return 'Este evento ya pasó';

  return null;
};

module.exports = ({ strapi }) => {
  const findEvent = (documentId) =>
    strapi.documents(EVENT).findOne({
      documentId,
      status: 'published',
      fields: ['date', 'canceled', 'hidden_location'],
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

  const viewerState = async (user, event) => ({
    going: await isParticipant(event, user),
    isOrganizer: Boolean(event.organizer) && event.organizer.documentId === user.documentId,
  });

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

      const state = await viewerState(user, event);

      if (going && state.isOrganizer) {
        throw new errors.ForbiddenError('Organizers do not attend their own events');
      }

      const closed = closedReason(event);

      if (closed) {
        throw new errors.ValidationError('Attendance is closed', { errors: { event: closed } });
      }

      await setParticipant(documentId, user.id, going);

      return viewerState(user, event);
    },
  };
};
