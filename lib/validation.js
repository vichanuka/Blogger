// Shared input validation for API routes.
import { BLOG_CATEGORIES } from "./categories.js";
import { normalizeTags } from "./tags.js";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MAX_EMAIL_LENGTH = 254;

export function normalizeEmail(value) {
  return `${value ?? ""}`.toLowerCase().trim();
}

export function isValidEmail(email) {
  return typeof email === "string" && email.length <= MAX_EMAIL_LENGTH && EMAIL_REGEX.test(email);
}

export { BLOG_CATEGORIES };
// Also used as the enum in lib/models/BlogModels.js.
export const BLOG_STATUSES = ["draft", "published"];

export const BLOG_LIMITS = {
  title: 150,
  description: 50_000,
  author: 60,
  authorImg: 500,
};

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

// Author images must be a file in /public (e.g. "/author_img.png") or an ImageKit URL,
// because next/image only loads remote images from hosts listed in next.config.mjs.
function isAllowedAuthorImg(value) {
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  return value.startsWith("https://ik.imagekit.io/");
}

/**
 * Validates the text fields of a blog submitted as FormData.
 * Returns { data } on success or { error } with a user-facing message.
 *
 * defaultStatus: used when the form sends no status. "draft" for new posts (nothing goes
 * live by accident); null when editing, which leaves status out so the current one is kept.
 */
export function validateBlogFields(formData, { defaultStatus = "draft" } = {}) {
  const read = (name) => `${formData.get(name) ?? ""}`.trim();

  const data = {
    title: read("title"),
    description: read("description"),
    category: read("category"),
    author: read("author"),
    authorImg: read("author_img") || "/author_img.png",
    status: read("status") || defaultStatus,
  };

  // Tags are optional. When editing, a form without a "tags" field keeps the current tags.
  if (formData.has("tags")) data.tags = normalizeTags(formData.get("tags"));

  if (data.status === null) {
    delete data.status;
  } else if (!BLOG_STATUSES.includes(data.status)) {
    return { error: `Status must be one of: ${BLOG_STATUSES.join(", ")}` };
  }

  if (!data.title) return { error: "Title is required" };
  if (!data.description) return { error: "Blog content is required" };
  if (!data.author) return { error: "Author is required" };

  for (const [field, max] of Object.entries(BLOG_LIMITS)) {
    if (data[field].length > max) {
      return { error: `${field} must be at most ${max} characters` };
    }
  }

  if (!BLOG_CATEGORIES.includes(data.category)) {
    return { error: `Category must be one of: ${BLOG_CATEGORIES.join(", ")}` };
  }

  if (!isAllowedAuthorImg(data.authorImg)) {
    return { error: "Author image must be a local path like /author_img.png or an ImageKit URL" };
  }

  return { data };
}

/** Validates an uploaded image File. Returns an error message or null. */
export function validateImageFile(file) {
  if (!file || typeof file === "string" || !file.name) return "Blog thumbnail image is required";
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return "Thumbnail must be a JPEG, PNG, WebP or GIF image";
  if (file.size > MAX_IMAGE_BYTES) return "Thumbnail must be 5 MB or smaller";
  return null;
}
