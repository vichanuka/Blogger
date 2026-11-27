import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import mongoose from "mongoose";
import { ConnectDB } from "@/lib/config/db";
import BlogModel from "@/lib/models/BlogModels";
import { sanitizeBlogHtml, toPlainExcerpt } from "@/lib/sanitize";

// Server-side data access for blog posts, shared by the public pages, the sitemap and /api/blog.
//
// Public (published) reads are cached by Next.js under the BLOGS_TAG tag, so pages don't hit the
// database on every visit. Every write in /api/blog calls revalidateBlogs() so readers see changes
// on their next request. Draft reads are never cached.

export const BLOGS_TAG = "blogs";
export const DEFAULT_PAGE_SIZE = 9;
export const MAX_PAGE_SIZE = 50;

// Safety net: even without a write, cached data is refreshed at least this often (seconds).
const REVALIDATE_SECONDS = 3600;

/** Marks all cached blog data stale. Call after any create / update / status change / delete. */
export function revalidateBlogs() {
  // { expire: 0 } = never serve the stale copy, so a deleted or unpublished post disappears
  // on the very next request instead of being shown once more.
  revalidateTag(BLOGS_TAG, { expire: 0 });
}

/**
 * Turns a lean Mongoose doc into plain JSON (string ids, ISO dates). The Next.js cache stores
 * results as JSON anyway; converting here keeps cached and uncached results identical.
 */
function toPlainBlog(doc) {
  return {
    ...doc,
    _id: String(doc._id),
    date: doc.date ? new Date(doc.date).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/**
 * One page of posts, newest first, each with a plain-text excerpt instead of the full body.
 * Returns { blogs, page, limit, total, totalPages }.
 */
export async function findBlogPage({ includeDrafts = false, category = null, page = 1, limit = DEFAULT_PAGE_SIZE } = {}) {
  const filter = includeDrafts ? {} : { status: "published" };
  if (category) filter.category = category;

  await ConnectDB();
  const [total, docs] = await Promise.all([
    BlogModel.countDocuments(filter),
    BlogModel.find(filter)
      // _id as a tie-breaker keeps the order stable, so posts don't repeat or vanish between pages.
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    // The list only needs a preview, so the full post body is not sent.
    blogs: docs.map(({ description, ...blog }) => ({
      ...toPlainBlog(blog),
      excerpt: toPlainExcerpt(description),
    })),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/** One post by slug or id, with its HTML sanitized (posts saved before sanitizing existed are made safe too). */
export async function findBlog({ slug, id, includeDrafts = false }) {
  let filter;
  if (id) {
    if (!mongoose.isValidObjectId(id)) return null;
    filter = { _id: id };
  } else if (slug) {
    filter = { slug: `${slug}`.toLowerCase().trim() };
  } else {
    return null;
  }
  if (!includeDrafts) filter.status = "published";

  await ConnectDB();
  const doc = await BlogModel.findOne(filter).lean();
  if (!doc) return null;
  return { ...toPlainBlog(doc), description: sanitizeBlogHtml(doc.description) };
}

const cacheOptions = { tags: [BLOGS_TAG], revalidate: REVALIDATE_SECONDS };

/** Cached: one page of published posts. */
export const getPublishedBlogPage = unstable_cache(
  ({ category = null, page = 1, limit = DEFAULT_PAGE_SIZE } = {}) =>
    findBlogPage({ includeDrafts: false, category, page, limit }),
  ["published-blog-page"],
  cacheOptions
);

/**
 * Cached: one published post by slug, or null.
 * Also wrapped in React cache() so the page and generateMetadata share a single lookup per request.
 */
export const getPublishedBlogBySlug = cache(
  unstable_cache(
    (slug) => findBlog({ slug, includeDrafts: false }),
    ["published-blog-by-slug"],
    cacheOptions
  )
);

/** Cached: slug + last-modified date of every published post, for the sitemap. */
export const getPublishedSlugs = unstable_cache(
  async () => {
    await ConnectDB();
    const docs = await BlogModel.find({ status: "published" }, { slug: 1, date: 1, updatedAt: 1 })
      .sort({ date: -1 })
      .lean();
    return docs.map((doc) => ({
      slug: doc.slug,
      lastModified: new Date(doc.updatedAt ?? doc.date ?? Date.now()).toISOString(),
    }));
  },
  ["published-blog-slugs"],
  cacheOptions
);
