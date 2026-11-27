import { NextResponse } from "next/server";
import { ConnectDB } from "@/lib/config/db";
import BlogModel from "@/lib/models/BlogModels";
import EmailModel from "@/lib/models/EmailModel";
import AuthorModel from "@/lib/models/AuthorModel";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { publishDueBlogs } from "@/lib/blogs";
import { BLOG_CATEGORIES } from "@/lib/categories";

// GET /api/admin/stats  (admin only) — numbers for the dashboard at /admin.

const DAY_MS = 24 * 60 * 60 * 1000;
const LIST_FIELDS = { title: 1, slug: 1, status: 1, updatedAt: 1, publishAt: 1, date: 1 };

/** [{ _id: key, count }] -> { key: count } with every expected key present. */
function countsBy(rows, keys) {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const { _id, count } of rows) if (_id in counts) counts[_id] = count;
  return counts;
}

export async function GET(request) {
  if (!(await verifyAdminSession(request))) return unauthorizedResponse("Admin authentication required");

  try {
    await publishDueBlogs({ force: true }); // so "scheduled" doesn't list posts that are already due
    await ConnectDB();
    const since = new Date(Date.now() - 30 * DAY_MS);

    const [byStatus, byCategory, subscribers, newSubscribers, recent, upcoming, lastSent, sentTotals, topTags, authors] =
      await Promise.all([
        BlogModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        BlogModel.aggregate([{ $match: { status: "published" } }, { $group: { _id: "$category", count: { $sum: 1 } } }]),
        EmailModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        EmailModel.countDocuments({ status: "confirmed", confirmedAt: { $gte: since } }),
        BlogModel.find({}, LIST_FIELDS).sort({ updatedAt: -1, _id: -1 }).limit(5).lean(),
        BlogModel.find({ status: "scheduled" }, LIST_FIELDS).sort({ publishAt: 1, _id: 1 }).limit(5).lean(),
        BlogModel.findOne({ newsletterSentAt: { $ne: null } }, { title: 1, slug: 1, newsletterSentAt: 1, newsletterStats: 1 })
          .sort({ newsletterSentAt: -1 })
          .lean(),
        BlogModel.aggregate([
          { $match: { newsletterSentAt: { $ne: null } } },
          { $group: { _id: null, posts: { $sum: 1 }, emails: { $sum: { $ifNull: ["$newsletterStats.sent", 0] } } } },
        ]),
        BlogModel.aggregate([
          { $match: { status: "published" } },
          { $unwind: "$tags" },
          { $group: { _id: "$tags", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 8 },
        ]),
        AuthorModel.estimatedDocumentCount(),
      ]);

    const posts = countsBy(byStatus, ["draft", "scheduled", "published"]);
    posts.total = posts.draft + posts.scheduled + posts.published;
    const subs = countsBy(subscribers, ["confirmed", "pending", "unsubscribed"]);

    return NextResponse.json({
      posts,
      categories: BLOG_CATEGORIES.map((category) => ({ category, count: countsBy(byCategory, BLOG_CATEGORIES)[category] })),
      subscribers: { ...subs, newLast30Days: newSubscribers },
      recent,
      upcoming,
      newsletter: {
        lastSent: lastSent ?? null,
        postsSent: sentTotals[0]?.posts ?? 0,
        emailsSent: sentTotals[0]?.emails ?? 0,
      },
      topTags: topTags.map((row) => ({ tag: row._id, count: row.count })),
      authors,
    });
  } catch (error) {
    console.error("GET /api/admin/stats error:", error);
    return NextResponse.json({ success: false, message: "Failed to load the dashboard" }, { status: 500 });
  }
}
