import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { ConnectDB } from "@/lib/config/db";
import AuthorModel from "@/lib/models/AuthorModel";
import BlogModel from "@/lib/models/BlogModels";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { listAuthorsWithCounts } from "@/lib/authors";
import { revalidateBlogs } from "@/lib/blogs";
import { ImageUploadError, deleteStoredImage, uploadImage } from "@/lib/images";
import { generateUniqueSlug } from "@/lib/slug";
import { DEFAULT_AUTHOR_AVATAR, readImageFile, validateAuthorFields, validateImageFile } from "@/lib/validation";

// Authors (admin only).
//   GET    /api/authors            { authors: [{ _id, name, slug, bio, avatar, posts: { draft, scheduled, published, total } }] }
//   POST   /api/authors            FormData: name, bio, avatar (optional image file)
//   PUT    /api/authors?id=<id>    same FormData; no avatar keeps the current photo, remove_avatar=1 resets it
//   DELETE /api/authors?id=<id>    only for authors without posts

function json(body, status = 200) {
  return NextResponse.json(body, { status });
}

function serverError(context, error) {
  console.error(`${context} error:`, error);
  // A failed photo upload has a message the admin can act on (e.g. wrong ImageKit keys).
  if (error instanceof ImageUploadError) return json({ success: false, message: error.message }, 502);
  return json({ success: false, message: "Something went wrong. Please try again." }, 500);
}

async function readAuthorForm(request) {
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return { error: "Invalid form data" };
  }
  const { data, error } = validateAuthorFields(formData);
  if (error) return { error };
  const avatar = readImageFile(formData, "avatar");
  if (avatar) {
    const imageError = validateImageFile(avatar, "Photo");
    if (imageError) return { error: imageError };
  }
  return { data, avatar, removeAvatar: formData.get("remove_avatar") === "1" };
}

function readId(request) {
  const id = request.nextUrl.searchParams.get("id");
  return id && mongoose.isValidObjectId(id) ? id : null;
}

export async function GET(request) {
  if (!(await verifyAdminSession(request))) return unauthorizedResponse("Admin authentication required");
  try {
    return json({ authors: await listAuthorsWithCounts() });
  } catch (error) {
    return serverError("GET /api/authors", error);
  }
}

export async function POST(request) {
  if (!(await verifyAdminSession(request))) return unauthorizedResponse("Admin authentication required");
  try {
    const form = await readAuthorForm(request);
    if (form.error) return json({ success: false, message: form.error }, 400);

    await ConnectDB();
    const uploaded = form.avatar ? await uploadImage(form.avatar, "/authors") : null;
    let author;
    try {
      // Same slug race handling as posts: retry once if the unique index rejects the slug.
      for (let attempt = 1; ; attempt++) {
        try {
          const slug = await generateUniqueSlug(AuthorModel, form.data.name);
          author = await AuthorModel.create({
            ...form.data,
            slug,
            avatar: uploaded?.url ?? DEFAULT_AUTHOR_AVATAR,
            avatarFileId: uploaded?.fileId ?? null,
          });
          break;
        } catch (error) {
          if (error.code !== 11000 || attempt >= 2) throw error;
        }
      }
    } catch (error) {
      if (uploaded) await deleteStoredImage(uploaded);
      throw error;
    }

    return json({ success: true, message: "Author added", author: { _id: String(author._id), name: author.name } });
  } catch (error) {
    return serverError("POST /api/authors", error);
  }
}

export async function PUT(request) {
  if (!(await verifyAdminSession(request))) return unauthorizedResponse("Admin authentication required");
  try {
    const id = readId(request);
    if (!id) return json({ success: false, message: "A valid author ID is required" }, 400);
    const form = await readAuthorForm(request);
    if (form.error) return json({ success: false, message: form.error }, 400);

    await ConnectDB();
    const existing = await AuthorModel.findById(id).lean();
    if (!existing) return json({ success: false, message: "Author not found" }, 404);

    const changes = { ...form.data };
    let uploaded = null;
    if (form.avatar) {
      uploaded = await uploadImage(form.avatar, "/authors");
      changes.avatar = uploaded.url;
      changes.avatarFileId = uploaded.fileId;
    } else if (form.removeAvatar) {
      changes.avatar = DEFAULT_AUTHOR_AVATAR;
      changes.avatarFileId = null;
    }

    let updated;
    try {
      updated = await AuthorModel.findByIdAndUpdate(id, { $set: changes }, { returnDocument: "after", runValidators: true }).lean();
    } catch (error) {
      if (uploaded) await deleteStoredImage(uploaded);
      throw error;
    }
    if (!updated) {
      if (uploaded) await deleteStoredImage(uploaded);
      return json({ success: false, message: "Author not found" }, 404);
    }

    // Keep the copies on their posts in sync. updatedAt is left alone: renaming an author
    // isn't an edit to the posts.
    await BlogModel.updateMany(
      { authorId: updated._id },
      { $set: { author: updated.name, authorImg: updated.avatar } },
      { timestamps: false }
    );
    revalidateBlogs();

    if (existing.avatar !== updated.avatar) {
      await deleteStoredImage({ url: existing.avatar, fileId: existing.avatarFileId });
    }
    return json({ success: true, message: "Author updated" });
  } catch (error) {
    return serverError("PUT /api/authors", error);
  }
}

export async function DELETE(request) {
  if (!(await verifyAdminSession(request))) return unauthorizedResponse("Admin authentication required");
  try {
    const id = readId(request);
    if (!id) return json({ success: false, message: "A valid author ID is required" }, 400);

    await ConnectDB();
    const posts = await BlogModel.countDocuments({ authorId: id });
    if (posts > 0) {
      return json(
        { success: false, message: `This author has ${posts} post(s). Give them another author first.` },
        409
      );
    }
    const author = await AuthorModel.findByIdAndDelete(id).lean();
    if (!author) return json({ success: false, message: "Author not found" }, 404);

    revalidateBlogs();
    await deleteStoredImage({ url: author.avatar, fileId: author.avatarFileId });
    return json({ success: true, message: "Author deleted" });
  } catch (error) {
    return serverError("DELETE /api/authors", error);
  }
}
