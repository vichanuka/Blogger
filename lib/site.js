// Site-wide settings used for metadata, the sitemap and robots.txt.

export const SITE_NAME = "Blogger";
export const SITE_DESCRIPTION =
  "Articles on technology, startups and lifestyle: practical ideas, stories and guides.";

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
