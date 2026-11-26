// One-time migration for Phase 2, step 2: gives every existing blog a slug and a status.
//
//   npm run migrate-blogs -- --dry-run   show what would change, write nothing
//   npm run migrate-blogs                back up the blogs, then migrate
//
// Safe to run more than once: posts that already have a slug / status are left alone.
// Before changing anything it saves every blog to backups/blogs-<timestamp>.json.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import BlogModel from "../lib/models/BlogModels.js";
import { generateUniqueSlug } from "../lib/slug.js";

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

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) fail("MONGODB_URI is not set. Make sure it is in .env.local.");

  await mongoose.connect(uri);
  try {
    // Work on the raw collection: existing documents don't satisfy the new schema yet.
    const collection = BlogModel.collection;
    const all = await collection.find({}).sort({ date: 1, _id: 1 }).toArray();
    const pending = all.filter((blog) => !blog.slug || !blog.status);

    console.log(`${all.length} blog(s) found, ${pending.length} need migrating.${dryRun ? " (dry run)" : ""}`);

    if (pending.length > 0 && !dryRun) {
      console.log(`Backup written to ${await backup(all)}`);
    }

    // Oldest posts first, so the original post keeps the plain slug and later
    // posts with the same title get -2, -3, ...
    for (const blog of pending) {
      const changes = {};
      if (!blog.slug) changes.slug = await generateUniqueSlug(BlogModel, blog.title, blog._id);
      if (!blog.status) changes.status = "published"; // existing posts stay visible

      console.log(`  ${blog._id}  "${blog.title}"  ->  ${JSON.stringify(changes)}`);
      if (!dryRun) {
        await collection.updateOne({ _id: blog._id }, { $set: changes });
      }
    }

    if (dryRun) {
      console.log("\nDry run complete. Nothing was changed.");
      return;
    }

    // Build the indexes now that every post has a unique slug. createIndexes() only
    // adds missing indexes; it never drops existing ones.
    await BlogModel.createIndexes();

    const missing = await collection.countDocuments({
      $or: [{ slug: { $exists: false } }, { slug: null }, { status: { $exists: false } }],
    });
    if (missing > 0) fail(`${missing} blog(s) still lack a slug or status.`);

    console.log(`\n✔ Migration complete. All ${all.length} blog(s) have a slug and a status.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => fail(error.message));
