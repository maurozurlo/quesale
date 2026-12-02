'use strict';

const { errors } = require('@strapi/utils');

const { findUserByClerkId } = require('../../../utils/users');

const EVENT = 'api::event.event';
const LOCATION_REQUEST = 'api::location-request.location-request';
const CATEGORY = 'api::category.category';
const FILE = 'plugin::upload.file';

/** Users who said they organize events ("Organizo eventos" or "¡Las dos cosas!"). */
const ORGANIZER_ROLES = ['organizer', 'both'];

/** What an organizer can answer to a location request. */
const REVIEW_STATUSES = ['approved', 'rejected'];
/** Pending requests first: they're the ones waiting for an answer. */
const REQUEST_ORDER = { pending: 0, approved: 1, rejected: 2 };

const TITLE_MAX = 120;
const LOCATION_MAX = 200;
const DESCRIPTION_MAX = 10000;
const PRICE_MAX = 10_000_000;
const MAX_YEARS_AHEAD = 2;
/** Slugs taken by the site's own pages under /eventos/ (client/app/eventos/nuevo). */
const RESERVED_SLUGS = new Set(['nuevo']);

const POPULATE = {
  poster: { fields: ['url', 'formats'] },
  categories: { fields: ['name'] },
  organizer: { fields: ['username'] },
};

/** The event as the organizer's edit form needs it, address included. */
const toEditableEvent = (event) => ({
  id: event.id,
  documentId: event.documentId,
  slug: event.slug,
  title: event.title ?? '',
  description: event.description ?? '',
  date: event.date ?? null,
  location: event.location ?? '',
  area: event.area ?? null,
  latitude: event.latitude ?? null,
  longitude: event.longitude ?? null,
  hidden_location: Boolean(event.hidden_location),
  price: event.price === null || event.price === undefined ? null : Number(event.price),
  canceled: Boolean(event.canceled),
  categories: (event.categories ?? []).map(({ id, documentId, name }) => ({ id, documentId, name })),
  poster: event.poster
    ? { id: event.poster.id, url: event.poster.url, formats: event.poster.formats ?? null }
    : null,
});

/** A location request as the organizer reviews it. */
const toLocationRequest = (request) => ({
  documentId: request.documentId,
  status: request.status,
  createdAt: request.createdAt,
  requester: request.requester
    ? {
        username: request.requester.username,
        avatar: request.requester.avatar
          ? { url: request.requester.avatar.url, formats: request.requester.avatar.formats ?? null }
          : null,
      }
    : null,
});

const REQUESTER_POPULATE = {
  requester: { fields: ['username'], populate: { avatar: { fields: ['url', 'formats'] } } },
};

/** "¡Fiesta en el Galpón!" → "fiesta-en-el-galpon" */
const slugify = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '') || 'evento';

const trimmed = (value) => (typeof value === 'string' ? value.trim() : '');

module.exports = ({ strapi }) => {
  const findUser = (clerkId) => findUserByClerkId(strapi, clerkId);

  const assertOrganizes = (event, user) => {
    if (event.organizer?.documentId !== user.documentId) {
      throw new errors.ForbiddenError('You do not organize this event');
    }
  };

  const findEvent = (documentId) =>
    strapi.documents(EVENT).findOne({ documentId, status: 'published', populate: POPULATE });

  const uniqueSlug = async (title) => {
    const base = slugify(title);

    for (let attempt = 1; attempt < 100; attempt++) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      const taken =
        RESERVED_SLUGS.has(slug) ||
        (await strapi.db.query(EVENT).findOne({ where: { slug }, select: ['id'] }));

      if (!taken) return slug;
    }

    return `${base}-${Date.now()}`;
  };

  /** Validate and normalize event input. Throws a ValidationError listing every problem. */
  const parseInput = async (input, current) => {
    const problems = {};
    const data = {};

    // title
    const title = trimmed(input.title);

    if (!title) problems.title = 'Ponele un título';
    else if (title.length > TITLE_MAX) problems.title = `Máximo ${TITLE_MAX} caracteres`;
    else data.title = title;

    // description (markdown, optional)
    const description = trimmed(input.description);

    if (description.length > DESCRIPTION_MAX) {
      problems.description = `Máximo ${DESCRIPTION_MAX} caracteres`;
    } else {
      data.description = description || null;
    }

    // date: must be in the future when set or changed
    const date = typeof input.date === 'string' && input.date ? new Date(input.date) : null;
    const dateChanged = !current || !current.date || date?.getTime() !== new Date(current.date).getTime();
    const latest = new Date();

    latest.setFullYear(latest.getFullYear() + MAX_YEARS_AHEAD);

    if (!date || Number.isNaN(date.getTime())) problems.date = 'Elegí el día y la hora';
    else if (dateChanged && date.getTime() < Date.now()) problems.date = 'Esa fecha ya pasó';
    else if (date > latest) problems.date = `Como mucho ${MAX_YEARS_AHEAD} años para adelante`;
    else data.date = date.toISOString();

    // location (always required; hidden_location only hides it from visitors)
    const location = trimmed(input.location).replace(/\s+/g, ' ');

    if (location.length < 3) problems.location = 'Contanos dónde es';
    else if (location.length > LOCATION_MAX) problems.location = `Máximo ${LOCATION_MAX} caracteres`;
    else data.location = location;

    data.hidden_location = input.hidden_location === true;

    // price: empty = not specified, 0 = free
    if (input.price === null || input.price === undefined || input.price === '') {
      data.price = null;
    } else {
      const price = Number(input.price);

      if (!Number.isFinite(price) || price < 0 || price > PRICE_MAX) problems.price = 'Precio inválido';
      else data.price = Math.round(price * 100) / 100;
    }

    // categories (at least one, by documentId)
    const categoryIds = Array.isArray(input.categories) ? [...new Set(input.categories.map(String))] : [];

    if (!categoryIds.length) {
      problems.categories = 'Elegí al menos una categoría';
    } else {
      const found = await strapi.documents(CATEGORY).findMany({
        filters: { documentId: { $in: categoryIds } },
        fields: ['id'],
      });

      if (found.length !== categoryIds.length) problems.categories = 'Opción inválida';
      else data.categories = categoryIds;
    }

    // poster (optional, an uploaded image id)
    if (input.poster === null || input.poster === undefined || input.poster === '') {
      data.poster = null;
    } else {
      const file = await strapi.db.query(FILE).findOne({ where: { id: Number(input.poster) } });

      if (file && file.mime?.startsWith('image/')) data.poster = file.id;
      else problems.poster = 'Imagen inválida';
    }

    // canceled (only meaningful once the event exists)
    data.canceled = current ? input.canceled === true : false;

    if (Object.keys(problems).length) {
      throw new errors.ValidationError('Invalid event', { errors: problems });
    }

    return data;
  };

  return {
    /** The event, if it exists and `clerkId` organizes it. */
    async findOne(clerkId, documentId) {
      const [user, event] = await Promise.all([findUser(clerkId), findEvent(documentId)]);

      if (!user || !event) return null;
      assertOrganizes(event, user);

      return toEditableEvent(event);
    },

    /** Create and publish an event. Null when the Clerk user has no profile. */
    async create(clerkId, input) {
      const user = await findUser(clerkId);

      if (!user) return null;
      if (!ORGANIZER_ROLES.includes(user.eventRole)) {
        throw new errors.ForbiddenError('Only organizers can create events');
      }

      const data = await parseInput(input, null);
      const created = await strapi.documents(EVENT).create({
        data: { ...data, slug: await uniqueSlug(data.title), organizer: user.documentId },
        status: 'published',
      });

      return toEditableEvent(await findEvent(created.documentId));
    },

    /** Update and republish an event. The slug never changes, so shared links keep working. */
    async update(clerkId, documentId, input) {
      const [user, current] = await Promise.all([findUser(clerkId), findEvent(documentId)]);

      if (!user || !current) return null;
      assertOrganizes(current, user);

      const data = await parseInput(input, current);

      await strapi.documents(EVENT).update({ documentId, data, status: 'published' });

      return toEditableEvent(await findEvent(documentId));
    },

    /** Who asked for the address of one of the organizer's events, pending first. */
    async locationRequests(clerkId, documentId) {
      const [user, event] = await Promise.all([findUser(clerkId), findEvent(documentId)]);

      if (!user || !event) return null;
      assertOrganizes(event, user);

      const requests = await strapi.documents(LOCATION_REQUEST).findMany({
        filters: { event: { documentId: { $eq: documentId } } },
        fields: ['status', 'createdAt'],
        populate: REQUESTER_POPULATE,
        sort: ['createdAt:asc'],
      });

      return requests
        .map(toLocationRequest)
        .sort((a, b) => REQUEST_ORDER[a.status] - REQUEST_ORDER[b.status]);
    },

    /** Approve or turn down a request for one of the organizer's events. Can be changed later. */
    async reviewLocationRequest(clerkId, requestDocumentId, status) {
      if (!REVIEW_STATUSES.includes(status)) {
        throw new errors.ValidationError('Invalid status', { errors: { status: 'Opción inválida' } });
      }

      const [user, request] = await Promise.all([
        findUser(clerkId),
        strapi.documents(LOCATION_REQUEST).findOne({
          documentId: requestDocumentId,
          fields: ['status'],
          populate: { event: { fields: ['title'], populate: { organizer: { fields: ['username'] } } } },
        }),
      ]);

      if (!user || !request?.event) return null;
      assertOrganizes(request.event, user);

      return toLocationRequest(
        await strapi.documents(LOCATION_REQUEST).update({
          documentId: requestDocumentId,
          data: { status },
          populate: REQUESTER_POPULATE,
        }),
      );
    },
  };
};
