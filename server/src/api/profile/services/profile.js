'use strict';

const { errors } = require('@strapi/utils');

const USER = 'plugin::users-permissions.user';
const ROLE = 'plugin::users-permissions.role';
const LINK = 'api::link.link';
const CATEGORY = 'api::category.category';
const GENDER = 'api::gender.gender';
const FILE = 'plugin::upload.file';

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,35}$/;
const URL_REGEX = /^https?:\/\/[^\s/$.?#][^\s]*$/i;
const MAX_LINKS = 5;
const MIN_AGE = 18;
const MAX_AGE = 120;
/** "Yo… voy a eventos / organizo eventos / ¡las dos cosas!" */
const EVENT_ROLES = ['attendee', 'organizer', 'both'];

const POPULATE = {
  avatar: { fields: ['url', 'formats'] },
  gender: { fields: ['name', 'publishedAt'] },
  categories: { fields: ['name', 'publishedAt'] },
  links: { fields: ['name', 'url', 'publishedAt'] },
};

/**
 * Relations from users (no draft & publish) to draft-and-publish types can point at both
 * the draft and the published row of the same document. Keep one entry per document,
 * preferring the published one.
 */
const uniqueDocuments = (items) => {
  const byDocument = new Map();

  for (const item of items ?? []) {
    const current = byDocument.get(item.documentId);

    if (!current || (!current.publishedAt && item.publishedAt)) byDocument.set(item.documentId, item);
  }

  return [...byDocument.values()];
};

/** The profile shape returned to the Next.js client. Never includes email or clerkId. */
const toProfile = (user) => ({
  id: user.id,
  documentId: user.documentId,
  username: user.username,
  fullname: user.fullname ?? null,
  age: user.age ?? null,
  eventRole: user.eventRole ?? null,
  gender: user.gender ? { documentId: user.gender.documentId, name: user.gender.name } : null,
  categories: uniqueDocuments(user.categories).map(({ id, documentId, name }) => ({
    id,
    documentId,
    name,
  })),
  links: uniqueDocuments(user.links).map(({ documentId, name, url }) => ({ documentId, name, url })),
  avatar: user.avatar
    ? { id: user.avatar.id, url: user.avatar.url, formats: user.avatar.formats ?? null }
    : null,
});

/** Turn an arbitrary string into a valid username candidate. */
const toUsernameBase = (value) => {
  const base = String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 30);

  return base.length >= 3 ? base : `usuario_${base}`.slice(0, 30);
};

const fail = (message, details = {}) => {
  throw new errors.ValidationError(message, details);
};

module.exports = ({ strapi }) => {
  // Guards against creating two profiles when parallel requests sync the same new user.
  const pendingSyncs = new Map();

  // `status: 'published'` so populated relations (categories, links…) are the published
  // versions, matching the ids the public API returns.
  const findByClerkId = (clerkId) =>
    strapi.documents(USER).findFirst({
      filters: { clerkId: { $eq: clerkId } },
      populate: POPULATE,
      status: 'published',
    });

  const isUsernameTaken = async (username, exceptDocumentId) => {
    const existing = await strapi.documents(USER).findFirst({
      filters: {
        username: { $eqi: username },
        ...(exceptDocumentId ? { documentId: { $ne: exceptDocumentId } } : {}),
      },
      fields: ['id'],
    });

    return Boolean(existing);
  };

  const uniqueUsername = async (candidate) => {
    const base = toUsernameBase(candidate);

    if (!(await isUsernameTaken(base))) return base;

    for (let attempt = 0; attempt < 20; attempt++) {
      const suffix = Math.floor(1000 + Math.random() * 9000);
      const name = `${base.slice(0, 30)}_${suffix}`;

      if (!(await isUsernameTaken(name))) return name;
    }

    throw new errors.ApplicationError('Could not generate a unique username');
  };

  const createOrLink = async ({ clerkId, email, username, name }) => {
    const normalizedEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;

    // An existing (pre-Clerk) account with the same verified email gets linked instead of duplicated.
    if (normalizedEmail) {
      const legacy = await strapi.documents(USER).findFirst({
        filters: { email: { $eqi: normalizedEmail }, clerkId: { $null: true } },
        fields: ['id'],
      });

      if (legacy) {
        await strapi.documents(USER).update({ documentId: legacy.documentId, data: { clerkId } });

        return toProfile(await findByClerkId(clerkId));
      }
    }

    const role = await strapi.db.query(ROLE).findOne({ where: { type: 'authenticated' } });

    await strapi
      .plugin('users-permissions')
      .service('user')
      .add({
        username: await uniqueUsername(
          username || normalizedEmail?.split('@')[0] || name || 'usuario',
        ),
        // Strapi requires an email; Clerk users without one get a non-routable placeholder.
        email: normalizedEmail ?? `${clerkId.toLowerCase()}@users.clerk.invalid`,
        provider: 'clerk',
        confirmed: true,
        blocked: false,
        role: role.id,
        clerkId,
      });

    return toProfile(await findByClerkId(clerkId));
  };

  /** Validate and normalize profile input. Throws a ValidationError listing every problem. */
  const parseInput = async (input, currentDocumentId) => {
    const problems = {};
    const data = {};

    // username
    const username = typeof input.username === 'string' ? input.username.trim() : '';

    if (!USERNAME_REGEX.test(username)) {
      problems.username = 'Entre 3 y 35 caracteres: letras, números o guion bajo';
    } else if (await isUsernameTaken(username, currentDocumentId)) {
      problems.username = 'Ese nombre de usuario ya está en uso';
    } else {
      data.username = username;
    }

    // fullname
    const fullname = typeof input.fullname === 'string' ? input.fullname.trim() : '';

    if (!fullname) problems.fullname = 'El campo no puede estar vacio';
    else if (fullname.length > 100) problems.fullname = 'Máximo 100 caracteres';
    else data.fullname = fullname;

    // age
    const age = Number(input.age);

    if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) {
      problems.age = `Tenés que tener entre ${MIN_AGE} y ${MAX_AGE} años`;
    } else {
      data.age = age;
    }

    // eventRole
    if (EVENT_ROLES.includes(input.eventRole)) data.eventRole = input.eventRole;
    else problems.eventRole = 'Contanos si vas, organizás o las dos cosas';

    // gender (optional, by documentId)
    if (input.gender) {
      const gender = await strapi.documents(GENDER).findOne({ documentId: String(input.gender) });

      if (gender) data.gender = gender.documentId;
      else problems.gender = 'Opción inválida';
    } else {
      data.gender = null;
    }

    // categories (at least one, by documentId)
    const categoryIds = Array.isArray(input.categories) ? [...new Set(input.categories.map(String))] : [];

    if (!categoryIds.length) {
      problems.categories = 'Por favor selecciona una opcion';
    } else {
      const found = await strapi.documents(CATEGORY).findMany({
        filters: { documentId: { $in: categoryIds } },
        fields: ['id'],
      });

      if (found.length !== categoryIds.length) problems.categories = 'Opción inválida';
      else data.categories = categoryIds;
    }

    // links
    const links = Array.isArray(input.links) ? input.links : [];

    if (links.length > MAX_LINKS) {
      problems.links = `Podes agregar hasta ${MAX_LINKS} links`;
    } else {
      const cleaned = links.map((link) => ({
        name: typeof link?.name === 'string' ? link.name.trim().slice(0, 50) : '',
        url: typeof link?.url === 'string' ? link.url.trim() : '',
      }));

      if (cleaned.some(({ name, url }) => !name || !URL_REGEX.test(url) || url.length > 500)) {
        problems.links = 'Algún link no es válido';
      } else {
        data.links = cleaned;
      }
    }

    // avatar (optional, an uploaded file id)
    if (input.avatar === null || input.avatar === undefined || input.avatar === '') {
      data.avatar = null;
    } else {
      const file = await strapi.db.query(FILE).findOne({ where: { id: Number(input.avatar) } });

      if (file && file.mime?.startsWith('image/')) data.avatar = file.id;
      else problems.avatar = 'Imagen inválida';
    }

    if (Object.keys(problems).length) fail('Invalid profile', { errors: problems });

    return data;
  };

  return {
    /**
     * Return the profile for `clerkId`. If there is none and `create` is set, link a
     * pre-existing account with the same email or create a new one. Otherwise null.
     */
    async sync({ clerkId, create, email, username, name }) {
      const existing = await findByClerkId(clerkId);

      if (existing) return toProfile(existing);
      if (!create) return null;

      if (!pendingSyncs.has(clerkId)) {
        pendingSyncs.set(
          clerkId,
          createOrLink({ clerkId, email, username, name }).finally(() =>
            pendingSyncs.delete(clerkId),
          ),
        );
      }

      return pendingSyncs.get(clerkId);
    },

    async update(clerkId, input) {
      const user = await findByClerkId(clerkId);

      if (!user) return null;

      const { links, ...data } = await parseInput(input, user.documentId);

      // Links are their own collection: replace the user's links with the submitted ones.
      for (const link of uniqueDocuments(user.links)) {
        await strapi.documents(LINK).delete({ documentId: link.documentId });
      }

      const created = [];

      for (const link of links) {
        created.push(await strapi.documents(LINK).create({ data: link, status: 'published' }));
      }

      await strapi.documents(USER).update({
        documentId: user.documentId,
        data: { ...data, links: created.map(({ documentId }) => documentId) },
      });

      return toProfile(await findByClerkId(clerkId));
    },
  };
};
