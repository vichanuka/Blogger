import { cache } from "react";
import { unstable_cache } from "next/cache";
import mongoose from "mongoose";
import { ConnectDB } from "@/lib/config/db";
import AuthorModel from "@/lib/models/AuthorModel";
import BlogModel from "@/lib/models/BlogModels";
import { BLOGS_TAG } from "@/lib/blogs";

// Author data for the public author pages, post bylines and the admin.
// Cached under the same tag as posts: every author write calls revalidateBlogs(), which also
// refreshes the posts that show the author's name and photo.

const cacheOptions = { tags: [BLOGS_TAG], revalidate: 3600 };

function toPlainAuthor(doc) {
  return {
    _id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    bio: doc.bio ?? "",
    avatar: doc.avatar,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  };
}

/** Admin: every author, A-Z, each with how many posts they have in each status. */
export async function listAuthorsWithCounts() {
  await ConnectDB();
  const [authors, counts] = await Promise.all([
    AuthorModel.find({}).collation({ locale: "en", strength: 2 }).sort({ name: 1 }).lean(),
    BlogModel.aggregate([
      { $match: { authorId: { $ne: null } } },
      { $group: { _id: { authorId: "$authorId", status: "$status" }, count: { $sum: 1 } } },
    ]),
  ]);
  return authors.map((author) => {
    const posts = { draft: 0, scheduled: 0, published: 0, total: 0 };
    for (const row of counts) {
      if (String(row._id.authorId) !== String(author._id)) continue;
      if (row._id.status in posts) posts[row._id.status] = row.count;
      posts.total += row.count;
    }
    return { ...toPlainAuthor(author), posts };
  });
}

/** Cached: one author by slug, or null. React cache() shares it between the page and its metadata. */
export const getAuthorBySlug = cache(
  unstable_cache(
    async (slug) => {
      await ConnectDB();
      const doc = await AuthorModel.findOne({ slug: `${slug}`.toLowerCase().trim() }).lean();
      return doc ? toPlainAuthor(doc) : null;
    },
    ["author-by-slug"],
    cacheOptions
  )
);

/** Cached: one author by id, or null (for the "About the author" box on posts). */
export const getAuthorById = cache(
  unstable_cache(
    async (id) => {
      if (!id || !mongoose.isValidObjectId(id)) return null;
      await ConnectDB();
      const doc = await AuthorModel.findById(id).lean();
      return doc ? toPlainAuthor(doc) : null;
    },
    ["author-by-id"],
    cacheOptions
  )
);

/** Cached: slug + latest post date of every author with at least one published post, for the sitemap. */
export const getPublishedAuthorSlugs = unstable_cache(
  async () => {
    await ConnectDB();
    const rows = await BlogModel.aggregate([
      { $match: { status: "published", authorId: { $ne: null } } },
      { $group: { _id: "$authorId", lastModified: { $max: { $ifNull: ["$updatedAt", "$date"] } } } },
      { $lookup: { from: AuthorModel.collection.name, localField: "_id", foreignField: "_id", as: "author" } },
      { $unwind: "$author" },
      { $project: { slug: "$author.slug", lastModified: 1 } },
    ]);
    return rows.map((row) => ({
      slug: row.slug,
      lastModified: row.lastModified ? new Date(row.lastModified).toISOString() : null,
    }));
  },
  ["published-author-slugs"],
  cacheOptions
);
