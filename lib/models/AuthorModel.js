import mongoose from "mongoose";
import { AUTHOR_LIMITS, DEFAULT_AUTHOR_AVATAR } from "../validation.js";

// A post's author. Posts keep a copy of the name and photo (blog.author / blog.authorImg) so
// listings don't need a second lookup; editing an author updates those copies on all their posts.
const Schema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: AUTHOR_LIMITS.name,
    },
    // URL of the author page, /author/<slug>. Set once when the author is created, so links
    // keep working after a rename.
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    bio: {
      type: String,
      default: "",
      maxlength: AUTHOR_LIMITS.bio,
    },
    // A file in public/ (the default) or an ImageKit URL.
    avatar: {
      type: String,
      default: DEFAULT_AUTHOR_AVATAR,
    },
    // ImageKit file id of an uploaded photo, so it can be deleted when replaced.
    avatarFileId: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

const AuthorModel = mongoose.models.author || mongoose.model("author", Schema);

export default AuthorModel;
