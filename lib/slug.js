// URL slug helpers. No "@/" imports here, so this file also works from scripts/.

export const MAX_SLUG_LENGTH = 80;

/**
 * Turns a title into a URL-safe slug.
 *   "My First Post!"     -> "my-first-post"
 *   "Café & Crème Brûlée" -> "cafe-creme-brulee"
 *   "What's New?"        -> "whats-new"
 * Returns "post" if nothing usable is left (e.g. a title made only of emoji).
 */
export function slugify(title) {
  const slug = `${title ?? ""}`
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // drop accents: é -> e
    .toLowerCase()
    .replace(/['’]/g, "") // "what's" -> "whats", not "what-s"
    .replace(/[^a-z0-9]+/g, "-") // anything else becomes a dash
    .replace(/^-+|-+$/g, "") // no leading/trailing dashes
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, ""); // slicing can leave a trailing dash
  return slug || "post";
}

/**
 * Returns a slug for `title` that no other blog uses yet: "my-post", then
 * "my-post-2", "my-post-3", ...
 *
 * @param Model     the Mongoose blog model
 * @param title     the post title
 * @param excludeId optional id of the post being updated, so it does not clash with itself
 *
 * Note: two posts with the same title saved at the same instant could both pick
 * the same slug; the unique index then rejects the second one (error code 11000).
 */
export async function generateUniqueSlug(Model, title, excludeId = null) {
  const base = slugify(title);
  const notSelf = excludeId ? { _id: { $ne: excludeId } } : {};

  for (let n = 1; n < 1000; n++) {
    const suffix = n === 1 ? "" : `-${n}`;
    const candidate = `${base.slice(0, MAX_SLUG_LENGTH - suffix.length)}${suffix}`;
    if (!(await Model.exists({ slug: candidate, ...notSelf }))) {
      return candidate;
    }
  }
  throw new Error(`Could not find a free slug for "${title}"`);
}
