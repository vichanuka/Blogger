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
    // Creation date (kept under its existing name so current data and pages still work).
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

const BlogModel = mongoose.models.blog || mongoose.model("blog", Schema);

export default BlogModel;
