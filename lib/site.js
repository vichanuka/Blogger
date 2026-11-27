// Site-wide settings used for metadata, the sitemap and robots.txt.

export const SITE_NAME = "Blogger";
export const SITE_DESCRIPTION =
  "Articles on technology, startups and lifestyle: practical ideas, stories and guides.";

/** Link to the RSS feed, for metadata `alternates.types`. Pages that set their own `alternates`
 * (e.g. a canonical URL) replace the layout's, so they spread this in again. */
export const RSS_ALTERNATE_TYPES = {
  "application/rss+xml": [{ url: "/feed.xml", title: `${SITE_NAME} RSS feed` }],
};

/**
 * Your profile URLs, shown as icons in the footer. Leave a value empty ("") to hide that icon.
 * Example: x: "https://x.com/yourname"
 */
export const SOCIAL_LINKS = {
  x: "",
  facebook: "",
  linkedin: "",
  github: "",
};

/**
 * The public base URL, e.g. "https://myblog.com" (no trailing slash). Set NEXT_PUBLIC_SITE_URL
 * in production; search engines and link previews need absolute URLs.
 * Falls back to Vercel's URL when deployed there, then to localhost for development.
 */
export function getSiteUrl() {
  const fromEnv =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    "http://localhost:3000";
  return fromEnv.replace(/\/+$/, "");
}

/** A setting is missing; the message says which one and is safe to show to the admin. */
export class ConfigError extends Error {}

/**
 * Throws in production when no public URL is configured. Used before sending email, because
 * links in an email can't be fixed after it is sent and must never point at localhost.
 */
export function assertSiteUrlConfigured() {
  if (process.env.NODE_ENV === "production" && getSiteUrl().startsWith("http://localhost")) {
    throw new ConfigError("Set NEXT_PUBLIC_SITE_URL to the site's public address before sending email.");
  }
}
