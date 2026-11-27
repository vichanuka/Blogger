// One-time migration: moves blog thumbnails that are still stored in public/ (from before
// ImageKit was added) to ImageKit, and points each blog at its new ImageKit URL.
//
//   npm run migrate-images -- --dry-run   show what would change, write nothing
//   npm run migrate-images                back up the blogs, then migrate
//
// Safe to run more than once: blogs whose image is already a URL are left alone.
// Before changing anything it saves every blog to backups/blogs-<timestamp>.json.
// It never deletes files from public/; it lists the ones nothing uses any more so
// you can remove them yourself.

import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import BlogModel from "../lib/models/BlogModels.js";
import { getImageKit } from "../lib/config/imagekit.js";

const dryRun = process.argv.includes("--dry-run");
const PUBLIC_DIR = path.join(process.cwd(), "public");
// Old uploads were saved as public/<timestamp>_<original name>.
const LEGACY_UPLOAD = /^\d{10,}_.+\.(png|jpe?g|webp|gif)$/i;

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

const isLocal = (image) => typeof image === "string" && image !== "" && !/^https?:\/\//i.test(image);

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
  const imagekit = dryRun ? null : getImageKit(); // fails early if ImageKit keys are missing

  await mongoose.connect(uri);
  try {
    const collection = BlogModel.collection;
    const all = await collection.find({}).toArray();
    const pending = all.filter((blog) => isLocal(blog.image));

    console.log(`${all.length} blog(s) found, ${pending.length} with a local thumbnail.${dryRun ? " (dry run)" : ""}`);

    if (pending.length > 0 && !dryRun) {
      console.log(`Backup written to ${await backup(all)}`);
    }

    let failed = 0;
    for (const blog of pending) {
      // basename() keeps the path inside public/ whatever is stored in the database.
      const fileName = path.basename(blog.image);
      const filePath = path.join(PUBLIC_DIR, fileName);

      let file;
      try {
        file = await readFile(filePath);
      } catch {
        console.log(`  ✖ ${blog._id}  "${blog.title}"  file not found: public/${fileName} (skipped)`);
        failed++;
        continue;
      }

      if (dryRun) {
        console.log(`  ${blog._id}  "${blog.title}"  public/${fileName}  ->  ImageKit /blogs/${fileName}`);
        continue;
      }

      const uploaded = await imagekit.upload({ file, fileName, folder: "/blogs" });
      await collection.updateOne(
        { _id: blog._id },
        { $set: { image: uploaded.url, imageFileId: uploaded.fileId } }
      );
      console.log(`  ✔ ${blog._id}  "${blog.title}"  ->  ${uploaded.url}`);
    }

    // Old upload files that no blog points at any more (after this run).
    const stillUsed = new Set(
      (await collection.find({}, { projection: { image: 1 } }).toArray())
        .filter((blog) => isLocal(blog.image))
        .map((blog) => path.basename(blog.image))
    );
    if (dryRun) pending.forEach((blog) => stillUsed.delete(path.basename(blog.image)));
    const unused = (await readdir(PUBLIC_DIR)).filter((name) => LEGACY_UPLOAD.test(name) && !stillUsed.has(name));
    if (unused.length > 0) {
      console.log(`\n${unused.length} old upload file(s) in public/ ${dryRun ? "would no longer be" : "are no longer"} used by any blog:`);
      unused.forEach((name) => console.log(`  public/${name}`));
    }

    if (failed > 0) fail(`${failed} blog(s) could not be migrated (see above).`);
    console.log(dryRun ? "\nDry run complete. Nothing was changed." : "\n✔ Migration complete.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => fail(error.message));
