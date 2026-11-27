import { getPublishedBlogPage } from "@/lib/blogs";
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site";

// RSS 2.0 feed of the 20 newest published posts, served at /feed.xml.
// The post data is cached under the "blogs" tag, so the feed updates when a post changes.

const FEED_SIZE = 20;

function escapeXml(value) {
  return `${value ?? ""}`
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const base = getSiteUrl();
  const { blogs } = await getPublishedBlogPage({ page: 1, limit: FEED_SIZE });

  const items = blogs
    .map((blog) => {
      const link = `${base}/blogs/${blog.slug}`;
      const categories = [blog.category, ...(blog.tags ?? [])]
        .map((c) => `      <category>${escapeXml(c)}</category>`)
        .join("\n");
      return `    <item>
      <title>${escapeXml(blog.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${escapeXml(blog.excerpt)}</description>
      <dc:creator>${escapeXml(blog.author)}</dc:creator>
      <pubDate>${new Date(blog.date).toUTCString()}</pubDate>
${categories}
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${escapeXml(`${base}/`)}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en</language>
    <atom:link href="${escapeXml(`${base}/feed.xml`)}" rel="self" type="application/rss+xml" />${blogs[0] ? `\n    <lastBuildDate>${new Date(blogs[0].updatedAt ?? blogs[0].date).toUTCString()}</lastBuildDate>` : ""}
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
