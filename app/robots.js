import { getSiteUrl } from "@/lib/site";

// Served at /robots.txt. The admin area and the JSON API are kept out of search results.
export default function robots() {
  const base = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
