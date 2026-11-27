import mongoose from "mongoose";
import { BLOG_STATUSES } from "../validation.js";

export { BLOG_STATUSES };

const Schema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    // URL-friendly id, e.g. "my-first-post". Set once when the post is created;
    // it does not change when the title is edited, so shared links keep working.
    slug: {
      type: String,
      required: true,
      unique: true, // also creates the index used for lookups by slug
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: BLOG_STATUSES,
      default: "draft",
      index: true,
    },
    description: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    // Normalized tags, e.g. ["web-design", "react"] (see lib/tags.js).
    tags: {
      type: [String],
      default: [],
    },
    // Plain text of the post body (no HTML), kept in sync on every save. Used only for
    // full-text search, so it is left out of what the API returns.
    contentText: {
      type: String,
      default: "",
    },
    // The author (lib/models/AuthorModel.js). author and authorImg below are copies of their
    // name and photo, kept in sync when the author is edited.
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "author",
      default: null,
    },
    author: {
      type: String,
      required: true,
    },
    image: {
      type: String,
      required: true,
    },
    imageFileId: {
      type: String,
      default: null,
    },
    authorImg: {
      type: String,
      required: true,
    },
    // When a "scheduled" post goes live. Cleared once it is published.
    publishAt: {
      type: Date,
      default: null,
    },
    // Set when the post was emailed to subscribers, so it is never sent twice.
    newsletterSentAt: {
      type: Date,
      default: null,
    },
    // Result of that send: how many emails were accepted / failed.
    newsletterStats: {
      sent: { type: Number },
      failed: { type: Number },
    },
    // Publication date shown on the post (kept under its existing name so current data and pages
    // still work). Set when the post is created, and again when a scheduled post goes live.
    date: {
      type: Date,
      default: Date.now,
    },
  },
  {
    // Adds updatedAt, maintained automatically on every save/update.
    timestamps: { createdAt: false, updatedAt: true },
  }
);

// Serves the public listing: published posts, optionally by category, newest first.
Schema.index({ status: 1, category: 1, date: -1, _id: -1 });
// Serves tag pages: published posts with a tag, newest first.
Schema.index({ status: 1, tags: 1, date: -1, _id: -1 });
// Serves author pages.
Schema.index({ status: 1, authorId: 1, date: -1, _id: -1 });
// Finds scheduled posts that are due.
Schema.index({ status: 1, publishAt: 1 });
// Full-text search. A match in the title counts most, then tags, then the body.
// (MongoDB allows one text index per collection.)
Schema.index(
  { title: "text", tags: "text", contentText: "text" },
  { name: "blog_text_search", weights: { title: 10, tags: 5, contentText: 1 } }
);

const BlogModel = mongoose.models.blog || mongoose.model("blog", Schema);

export default BlogModel;
