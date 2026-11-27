// One-time migration for double opt-in: gives subscribers from before it existed a status,
// removes duplicate copies of the same address (possible before the unique index was built),
// and builds the indexes.
//
//   npm run migrate-subscribers -- --dry-run     show what would change, write nothing
//   npm run migrate-subscribers                  mark them "confirmed" (they signed up through
//                                                the form themselves, so they keep getting emails)
//   npm run migrate-subscribers -- --reconfirm   mark them "pending" instead: they get no
//                                                newsletter until they subscribe again and confirm
//
// Safe to run more than once: subscribers that already have a status are left alone.
// Of duplicate records for one address, the earliest sign-up is kept.
// Before changing anything it saves every subscriber to backups/subscribers-<timestamp>.json.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import EmailModel from "../lib/models/EmailModel.js";

const dryRun = process.argv.includes("--dry-run");
const newStatus = process.argv.includes("--reconfirm") ? "pending" : "confirmed";

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

/** Every record of an address except the earliest sign-up. */
function findDuplicates(subscribers) {
  const sorted = [...subscribers].sort(
    (a, b) => (a.date ?? 0) - (b.date ?? 0) || String(a._id).localeCompare(String(b._id))
  );
  const seen = new Set();
  return sorted.filter((s) => {
    const key = `${s.email}`.toLowerCase().trim();
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) fail("MONGODB_URI is not set. Make sure it is in .env.local.");

  await mongoose.connect(uri);
  try {
    const collection = EmailModel.collection;
    const all = await collection.find({}).toArray();
    const pending = all.filter((s) => !s.status);
    const duplicates = findDuplicates(all);

    console.log(
      `${all.length} subscriber(s) found, ${pending.length} without a status -> "${newStatus}", ` +
        `${duplicates.length} duplicate record(s) to remove.${dryRun ? " (dry run)" : ""}`
    );
    if (dryRun) {
      console.log("\nDry run complete. Nothing was changed.");
      return;
    }

    if (pending.length > 0 || duplicates.length > 0) {
      const dir = path.join(process.cwd(), "backups");
      await mkdir(dir, { recursive: true });
      const file = path.join(dir, `subscribers-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
      await writeFile(file, JSON.stringify(all, null, 2));
      console.log(`Backup written to ${file}`);
    }

    if (duplicates.length > 0) {
      const removed = await collection.deleteMany({ _id: { $in: duplicates.map((d) => d._id) } });
      console.log(`Removed ${removed.deletedCount} duplicate record(s).`);
    }

    if (pending.length > 0) {
      const set = { status: newStatus, unsubscribedAt: null, confirmationSentAt: null };
      const result = await collection.updateMany(
        { status: { $exists: false } },
        newStatus === "confirmed"
          ? // Their sign-up date is the best record of when they agreed to receive emails.
            [{ $set: { ...set, confirmedAt: { $ifNull: ["$date", "$$NOW"] } } }]
          : { $set: { ...set, confirmedAt: null } }
      );
      console.log(`Updated ${result.modifiedCount} subscriber(s).`);
    }

    // Builds the unique email index (it could not exist while duplicates did).
    await EmailModel.createIndexes();
    console.log("\n✔ Migration complete. Indexes are in place.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => fail(error.message));
