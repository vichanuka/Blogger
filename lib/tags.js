// Blog tag helpers. No "@/" imports, so this file also works from scripts/ and client components.
import { slugify } from "./slug.js";

export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 30;

/**
 * Turns user input into a clean list of tags. Accepts "React, Web Design" or an array.
 * Each tag becomes URL-safe and lowercase ("Web Design" -> "web-design"), duplicates and
 * empty entries are dropped, and at most MAX_TAGS are kept.
 */
export function normalizeTags(input) {
  const raw = Array.isArray(input) ? input : `${input ?? ""}`.split(",");
  const tags = [];
  for (const value of raw) {
    // slugify() returns "post" when nothing usable is left, so check for letters/digits first.
    if (!/[\p{L}\p{N}]/u.test(`${value ?? ""}`)) continue;
    const tag = slugify(value).slice(0, MAX_TAG_LENGTH).replace(/-+$/g, "");
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length === MAX_TAGS) break;
  }
  return tags;
}

/** True if `value` already looks like a normalized tag (used to validate /tag/[tag] URLs). */
export function isValidTag(value) {
  return typeof value === "string" && value.length <= MAX_TAG_LENGTH && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
}
