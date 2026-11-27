import { getPublishedSlugs } from "@/lib/blogs";
import { getSiteUrl } from "@/lib/site";

// Served at /sitemap.xml. Lists the home page and every published post.
// The data is cached under the "blogs" tag, so publishing or deleting a post updates it.
export default async function sitemap() {
  const base = getSiteUrl();
  const posts = await getPublishedSlugs();

  return [
    {
      url: `${base}/`,
      lastModified: posts[0]?.lastModified ?? new Date().toISOString(),
      changeFrequency: "daily",
      priority: 1,
    },
    ...posts.map(({ slug, lastModified }) => ({
      url: `${base}/blogs/${slug}`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    })),
  ];
}
