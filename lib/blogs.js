import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import mongoose from "mongoose";
import { ConnectDB } from "@/lib/config/db";
import BlogModel from "@/lib/models/BlogModels";
import { readingMinutes, sanitizeBlogHtml, toPlainExcerpt } from "@/lib/sanitize";

// Server-side data access for blog posts, shared by the public pages, the sitemap, the RSS feed
// and /api/blog.
//
// Public (published) reads are cached by Next.js under the BLOGS_TAG tag, so pages don't hit the
// database on every visit. Every write in /api/blog calls revalidateBlogs() so readers see changes
// on their next request. Draft reads and searches are never cached.

export const BLOGS_TAG = "blogs";
export const DEFAULT_PAGE_SIZE = 9;
export const MAX_PAGE_SIZE = 50;
export const MAX_SEARCH_LENGTH = 100;

// Safety net: even without a write, cached data is refreshed at least this often (seconds).
const REVALIDATE_SECONDS = 3600;

// contentText is a search-only copy of the body; never send it to pages or API clients.
const PUBLIC_FIELDS = "-contentText";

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
  // Drop the search-only fields (contentText, and the relevance score on search results).
  const { contentText, score, ...rest } = doc;
  return {
    ...rest,
    _id: String(doc._id),
    tags: doc.tags ?? [],
    date: doc.date ? new Date(doc.date).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/** A list entry: everything except the body, plus an excerpt and the reading time. */
function toListItem({ description, ...blog }) {
  return {
    ...toPlainBlog(blog),
    excerpt: toPlainExcerpt(description),
    readingMinutes: readingMinutes(description),
  };
}

/**
 * One page of posts with a plain-text excerpt instead of the full body.
 *   includeDrafts  admin listing (all statuses)
 *   category, tag  filters
 *   query          full-text search words; results are then ordered by relevance
 * Returns { blogs, page, limit, total, totalPages }.
 */
export async function findBlogPage({
  includeDrafts = false,
  category = null,
  tag = null,
  query = null,
  page = 1,
  limit = DEFAULT_PAGE_SIZE,
} = {}) {
  const filter = includeDrafts ? {} : { status: "published" };
  if (category) filter.category = category;
  if (tag) filter.tags = tag;

  // _id as a tie-breaker keeps the order stable, so posts don't repeat or vanish between pages.
  let sort = { date: -1, _id: -1 };
  let projection = PUBLIC_FIELDS;
  if (query) {
    filter.$text = { $search: query };
    projection = { contentText: 0, score: { $meta: "textScore" } };
    sort = { score: { $meta: "textScore" }, ...sort };
  }

  await ConnectDB();
  const [total, docs] = await Promise.all([
    BlogModel.countDocuments(filter),
    BlogModel.find(filter, projection)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    blogs: docs.map(toListItem),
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
  const doc = await BlogModel.findOne(filter, PUBLIC_FIELDS).lean();
  if (!doc) return null;
  return {
    ...toPlainBlog(doc),
    description: sanitizeBlogHtml(doc.description),
    readingMinutes: readingMinutes(doc.description),
  };
}

const cacheOptions = { tags: [BLOGS_TAG], revalidate: REVALIDATE_SECONDS };

/** Cached: one page of published posts, optionally by category or tag. */
export const getPublishedBlogPage = unstable_cache(
  ({ category = null, tag = null, page = 1, limit = DEFAULT_PAGE_SIZE } = {}) =>
    findBlogPage({ includeDrafts: false, category, tag, page, limit }),
  ["published-blog-page"],
  cacheOptions
);

/** Not cached (every query differs): full-text search over published posts. */
export function searchPublishedBlogs({ query, page = 1, limit = DEFAULT_PAGE_SIZE }) {
  return findBlogPage({ includeDrafts: false, query, page, limit });
}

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

/**
 * Cached: up to `limit` published posts related to one post. Posts sharing more tags rank
 * first, then posts in the same category, newest first among equals.
 */
export const getRelatedBlogs = unstable_cache(
  async ({ id, category, tags = [], limit = 3 }) => {
    await ConnectDB();
    const candidates = await BlogModel.find(
      {
        status: "published",
        _id: { $ne: id },
        $or: [{ category }, ...(tags.length ? [{ tags: { $in: tags } }] : [])],
      },
      { description: 1, title: 1, slug: 1, image: 1, category: 1, tags: 1, date: 1, updatedAt: 1, author: 1 }
    )
      .sort({ date: -1, _id: -1 })
      .limit(30)
      .lean();

    const score = (doc) =>
      (doc.tags ?? []).filter((tag) => tags.includes(tag)).length * 2 + (doc.category === category ? 1 : 0);
    // Array sort is stable, so equal scores keep the newest-first order from the query.
    return candidates
      .map((doc) => ({ doc, score: score(doc) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ doc }) => toListItem(doc));
  },
  ["related-blogs"],
  cacheOptions
);

/**
 * Cached: the published posts just before and after one post in date order.
 * Returns { older, newer }, each { title, slug } or null.
 */
export const getAdjacentBlogs = unstable_cache(
  async ({ id, date }) => {
    await ConnectDB();
    const fields = { title: 1, slug: 1, _id: 0 };
    const at = new Date(date);
    const objectId = new mongoose.Types.ObjectId(id);
    // Same ordering as the listings (date, then _id), so posts with equal dates still chain.
    const [older, newer] = await Promise.all([
      BlogModel.findOne(
        { status: "published", $or: [{ date: { $lt: at } }, { date: at, _id: { $lt: objectId } }] },
        fields
      ).sort({ date: -1, _id: -1 }).lean(),
      BlogModel.findOne(
        { status: "published", $or: [{ date: { $gt: at } }, { date: at, _id: { $gt: objectId } }] },
        fields
      ).sort({ date: 1, _id: 1 }).lean(),
    ]);
    return { older: older ?? null, newer: newer ?? null };
  },
  ["adjacent-blogs"],
  cacheOptions
);

/** Cached: every tag used by a published post, with how many posts use it, most used first. */
export const getPublishedTags = unstable_cache(
  async () => {
    await ConnectDB();
    const rows = await BlogModel.aggregate([
      { $match: { status: "published" } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 }, lastModified: { $max: { $ifNull: ["$updatedAt", "$date"] } } } },
      { $sort: { count: -1, _id: 1 } },
    ]);
    return rows.map((row) => ({
      tag: row._id,
      count: row.count,
      lastModified: row.lastModified ? new Date(row.lastModified).toISOString() : null,
    }));
  },
  ["published-tags"],
  cacheOptions
);

/** Cached: slug + last-modified date of every published post, for the sitemap. */
export const getPublishedSlugs = unstable_cache(
  async () => {
    await ConnectDB();
    const docs = await BlogModel.find({ status: "published" }, { slug: 1, date: 1, updatedAt: 1, category: 1 })
      .sort({ date: -1 })
      .lean();
    return docs.map((doc) => ({
      slug: doc.slug,
      category: doc.category,
      lastModified: new Date(doc.updatedAt ?? doc.date ?? Date.now()).toISOString(),
    }));
  },
  ["published-blog-slugs"],
  cacheOptions
);
