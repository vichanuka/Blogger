import { getPublishedSlugs, getPublishedTags } from "@/lib/blogs";
import { getPublishedAuthorSlugs } from "@/lib/authors";
import { BLOG_CATEGORIES, categorySlug } from "@/lib/categories";
import { getSiteUrl } from "@/lib/site";

// Served at /sitemap.xml. Lists the home page, every published post, and the category, tag and
// author pages that have posts. The data is cached under the "blogs" tag, so publishing or
// deleting a post updates it.
export default async function sitemap() {
  const base = getSiteUrl();
  const [posts, tags, authors] = await Promise.all([getPublishedSlugs(), getPublishedTags(), getPublishedAuthorSlugs()]);
  const newest = posts[0]?.lastModified ?? new Date().toISOString();

  const categories = BLOG_CATEGORIES.map((category) => ({
    category,
    lastModified: posts.find((post) => post.category === category)?.lastModified,
  })).filter((c) => c.lastModified); // skip categories with no published posts

  return [
    { url: `${base}/`, lastModified: newest, changeFrequency: "daily", priority: 1 },
    ...posts.map(({ slug, lastModified }) => ({
      url: `${base}/blogs/${slug}`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    })),
    ...categories.map(({ category, lastModified }) => ({
      url: `${base}/category/${categorySlug(category)}`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.6,
    })),
    ...authors.map(({ slug, lastModified }) => ({
      url: `${base}/author/${slug}`,
      lastModified: lastModified ?? newest,
      changeFrequency: "weekly",
      priority: 0.5,
    })),
    ...tags.map(({ tag, lastModified }) => ({
      url: `${base}/tag/${tag}`,
      lastModified: lastModified ?? newest,
      changeFrequency: "weekly",
      priority: 0.4,
    })),
  ];
}
