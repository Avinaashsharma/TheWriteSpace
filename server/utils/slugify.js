export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const toSlug = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Generate a unique URL-friendly slug for a Mongoose model with a `slug` field.
 */
export const generateUniqueSlug = async (Model, sourceText, fallback = 'item', excludeId = null) => {
  const baseSlug = toSlug(sourceText) || fallback;
  const query = { slug: new RegExp(`^${escapeRegex(baseSlug)}(?:-(\\d+))?$`) };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const existing = await Model.find(query).select('slug').lean();
  if (existing.length === 0) return baseSlug;

  const taken = new Set(existing.map((doc) => doc.slug));
  if (!taken.has(baseSlug)) return baseSlug;

  let suffix = 2;
  while (taken.has(`${baseSlug}-${suffix}`)) {
    suffix += 1;
  }
  return `${baseSlug}-${suffix}`;
};
