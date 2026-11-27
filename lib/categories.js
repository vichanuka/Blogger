// The one list of blog categories. Used by the API validation, the admin form and the public
// category filter. Plain data with no imports, so it is safe to use in client components.
// To add a category, add it here; existing posts keep whatever category they were saved with.
export const BLOG_CATEGORIES = ["Technology", "Startup", "Lifestyle"];

/** URL segment for a category page: "Technology" -> "technology" (used as /category/technology). */
export function categorySlug(category) {
  return `${category}`.toLowerCase();
}

/** The category for a URL segment ("technology" -> "Technology"), or null if there is none. */
export function categoryFromSlug(slug) {
  return BLOG_CATEGORIES.find((category) => categorySlug(category) === `${slug}`.toLowerCase()) ?? null;
}
