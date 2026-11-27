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

/** Escapes text for use inside a RegExp / MongoDB $regex, so it matches literally. */
export function escapeRegex(value) {
  return `${value}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const OBJECT_ID = /^[a-f0-9]{24}$/i;

export { BLOG_CATEGORIES };
// Also used as the enum in lib/models/BlogModels.js.
//   draft      only admins can see it
//   scheduled  goes live by itself at publishAt (see publishDueBlogs in lib/blogs.js)
//   published  public
export const BLOG_STATUSES = ["draft", "scheduled", "published"];

export const BLOG_LIMITS = {
  title: 150,
  description: 50_000,
};

export const AUTHOR_LIMITS = {
  name: 60,
  bio: 500,
};

export const DEFAULT_AUTHOR_AVATAR = "/author_img.png";

// How far ahead a post can be scheduled.
export const MIN_SCHEDULE_LEAD_MS = 60 * 1000; // at least a minute from now
export const MAX_SCHEDULE_AHEAD_MS = 366 * 24 * 60 * 60 * 1000; // about a year

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Checks the publish time of a scheduled post (an ISO date string from the form).
 * Returns { publishAt: Date } or { error }.
 */
export function validateSchedule(value, now = Date.now()) {
  if (!value) return { error: "Choose a date and time to publish the post" };
  const publishAt = new Date(`${value}`);
  if (Number.isNaN(publishAt.getTime())) return { error: "The publish date is not a valid date" };
  if (publishAt.getTime() < now + MIN_SCHEDULE_LEAD_MS) {
    return { error: "The publish time must be at least a minute in the future" };
  }
  if (publishAt.getTime() > now + MAX_SCHEDULE_AHEAD_MS) {
    return { error: "Posts can be scheduled at most a year ahead" };
  }
  return { publishAt };
}

/**
 * Validates the text fields of a blog submitted as FormData.
 * Returns { data } on success or { error } with a user-facing message.
 *
 * data.authorId is only checked for shape here; the route looks the author up and copies
 * their name and photo onto the post.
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
    authorId: read("author_id"),
    status: read("status") || defaultStatus,
  };

  // Tags are optional. When editing, a form without a "tags" field keeps the current tags.
  if (formData.has("tags")) data.tags = normalizeTags(formData.get("tags"));

  if (data.status === null) {
    delete data.status;
  } else if (!BLOG_STATUSES.includes(data.status)) {
    return { error: `Status must be one of: ${BLOG_STATUSES.join(", ")}` };
  } else if (data.status === "scheduled") {
    const { publishAt, error } = validateSchedule(read("publish_at"));
    if (error) return { error };
    data.publishAt = publishAt;
  } else {
    data.publishAt = null; // drafts and published posts have no pending schedule
  }

  if (!data.title) return { error: "Title is required" };
  if (!data.description) return { error: "Blog content is required" };
  if (!data.authorId) return { error: "Choose an author" };
  if (!OBJECT_ID.test(data.authorId)) return { error: "Unknown author" };

  for (const [field, max] of Object.entries(BLOG_LIMITS)) {
    if (data[field].length > max) {
      return { error: `${field} must be at most ${max} characters` };
    }
  }

  if (!BLOG_CATEGORIES.includes(data.category)) {
    return { error: `Category must be one of: ${BLOG_CATEGORIES.join(", ")}` };
  }

  return { data };
}

/** Validates the text fields of an author submitted as FormData. Returns { data } or { error }. */
export function validateAuthorFields(formData) {
  const data = {
    name: `${formData.get("name") ?? ""}`.trim(),
    bio: `${formData.get("bio") ?? ""}`.trim(),
  };
  if (!data.name) return { error: "Name is required" };
  for (const [field, max] of Object.entries(AUTHOR_LIMITS)) {
    if (data[field].length > max) return { error: `${field} must be at most ${max} characters` };
  }
  return { data };
}

/**
 * Validates an uploaded image File. Returns an error message or null.
 *   label  what the image is, for the messages ("Thumbnail", "Photo")
 */
export function validateImageFile(file, label = "Thumbnail") {
  if (!file || typeof file === "string" || !file.name) return `${label} image is required`;
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return `${label} must be a JPEG, PNG, WebP or GIF image`;
  if (file.size > MAX_IMAGE_BYTES) return `${label} must be 5 MB or smaller`;
  return null;
}

/** The image File in a form field, or null when none was chosen. */
export function readImageFile(formData, name) {
  const file = formData.get(name);
  return file && typeof file !== "string" && file.size > 0 ? file : null;
}
