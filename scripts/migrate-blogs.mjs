// Brings existing blogs up to the current schema:
//   - a slug and a status (added when slugs/drafts were introduced)
//   - tags and contentText, the plain-text copy of the body used for search (added with search)
//   - an author record (added with authors): one is created per distinct author name, with the
//     post's author photo, and each post is linked to it
// and builds the database indexes, including the full-text search index.
//
//   npm run migrate-blogs -- --dry-run   show what would change, write nothing
//   npm run migrate-blogs                back up the blogs, then migrate
//
// Safe to run more than once: fields that are already set are left alone.
// Before changing anything it saves every blog to backups/blogs-<timestamp>.json.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import BlogModel from "../lib/models/BlogModels.js";
import AuthorModel from "../lib/models/AuthorModel.js";
import { generateUniqueSlug } from "../lib/slug.js";
import { htmlToPlainText } from "../lib/sanitize.js";
import { DEFAULT_AUTHOR_AVATAR } from "../lib/validation.js";

const dryRun = process.argv.includes("--dry-run");

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

async function backup(blogs) {
  const dir = path.join(process.cwd(), "backups");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `blogs-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await writeFile(file, JSON.stringify(blogs, null, 2));
  return file;
}

/** The author record for a name: an existing one, or a new one (none is written in a dry run). */
async function authorFor(blog, created) {
  const name = `${blog.author ?? ""}`.trim() || "Unknown";
  const existing = created.get(name) ?? (await AuthorModel.findOne({ name }).lean());
  if (existing) {
    created.set(name, existing);
    return existing;
  }
  const avatar = blog.authorImg || DEFAULT_AUTHOR_AVATAR;
  const author = dryRun
    ? { _id: `<new author "${name}">`, name, avatar }
    : (await AuthorModel.create({ name, slug: await generateUniqueSlug(AuthorModel, name), avatar })).toObject();
  console.log(`  ${dryRun ? "would create" : "created"} author "${name}"`);
  created.set(name, author);
  return author;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) fail("MONGODB_URI is not set. Make sure it is in .env.local.");

  await mongoose.connect(uri);
  try {
    // Work on the raw collection: existing documents don't satisfy the new schema yet.
    const collection = BlogModel.collection;
    const all = await collection.find({}).sort({ date: 1, _id: 1 }).toArray();
    const pending = all.filter(
      (blog) =>
        !blog.slug || !blog.status || !Array.isArray(blog.tags) || typeof blog.contentText !== "string" || !blog.authorId
    );

    console.log(`${all.length} blog(s) found, ${pending.length} need migrating.${dryRun ? " (dry run)" : ""}`);

    if (pending.length > 0 && !dryRun) {
      console.log(`Backup written to ${await backup(all)}`);
    }

    const authors = new Map(); // name -> author record, so each name gets one author

    // Oldest posts first, so the original post keeps the plain slug and later
    // posts with the same title get -2, -3, ...
    for (const blog of pending) {
      const changes = {};
      if (!blog.slug) changes.slug = await generateUniqueSlug(BlogModel, blog.title, blog._id);
      if (!blog.status) changes.status = "published"; // existing posts stay visible
      if (!Array.isArray(blog.tags)) changes.tags = [];
      if (typeof blog.contentText !== "string") changes.contentText = htmlToPlainText(blog.description);
      if (!blog.authorId) {
        const author = await authorFor(blog, authors);
        changes.authorId = author._id;
        // The post shows the author record's name and photo from now on.
        changes.author = author.name;
        changes.authorImg = author.avatar;
      }

      // contentText can be long; show its size instead of the text.
      const shown = { ...changes };
      if (shown.contentText !== undefined) shown.contentText = `<${shown.contentText.length} chars>`;
      console.log(`  ${blog._id}  "${blog.title}"  ->  ${JSON.stringify(shown)}`);
      if (!dryRun) {
        await collection.updateOne({ _id: blog._id }, { $set: changes });
      }
    }

    if (dryRun) {
      console.log("\nDry run complete. Nothing was changed.");
      return;
    }

    // Build the indexes (unique slug, listings, full-text search) now that every post has the
    // fields. createIndexes() only adds missing indexes; it never drops existing ones.
    await BlogModel.createIndexes();
    await AuthorModel.createIndexes();

    const missing = await collection.countDocuments({
      $or: [
        { slug: { $exists: false } },
        { slug: null },
        { status: { $exists: false } },
        { tags: { $exists: false } },
        { contentText: { $exists: false } },
        { authorId: { $exists: false } },
        { authorId: null },
      ],
    });
    if (missing > 0) fail(`${missing} blog(s) are still missing a field.`);

    console.log(`\n✔ Migration complete. All ${all.length} blog(s) are up to date and the indexes are built.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => fail(error.message));
