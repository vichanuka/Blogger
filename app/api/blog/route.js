import { ConnectDB } from "@/lib/config/db";
import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import mongoose from "mongoose";
import BlogModel, { BLOG_STATUSES } from "@/lib/models/BlogModels";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { getImageKit } from "@/lib/config/imagekit";
import { htmlToPlainText, sanitizeBlogHtml, toPlainExcerpt } from "@/lib/sanitize";
import { isValidTag } from "@/lib/tags";
import { validateBlogFields, validateImageFile, BLOG_CATEGORIES } from "@/lib/validation";
import { generateUniqueSlug } from "@/lib/slug";
import {
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
    MAX_SEARCH_LENGTH,
    findBlog,
    findBlogPage,
    getPublishedBlogBySlug,
    getPublishedBlogPage,
    revalidateBlogs,
} from "@/lib/blogs";

// Strip anything that is not a plain letter, digit, dot, dash or underscore from
// uploaded file names before they are used as the ImageKit file name.
function safeFileName(name) {
    const cleaned = `${name}`.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
    return cleaned || "image";
}

function parsePositiveInt(value, fallback) {
    const n = Number.parseInt(value, 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
}

function badRequest(message) {
    return { response: NextResponse.json({ success: false, message }, { status: 400 }) };
}

/**
 * Reads and validates the blog form sent by POST and PUT.
 * Returns { data, image } (image is null when none was sent), or { response } with a 400 to return as-is.
 *   imageRequired  POST needs a thumbnail; PUT keeps the current one if none is sent
 *   defaultStatus  status to use when the form has none (null = leave it out, keep the current one)
 */
async function parseBlogForm(request, { imageRequired, defaultStatus }) {
    let formData;
    try {
        formData = await request.formData();
    } catch {
        return badRequest("Invalid form data");
    }

    const { data, error } = validateBlogFields(formData, { defaultStatus });
    if (error) return badRequest(error);

    const file = formData.get('image');
    const hasImage = file && typeof file !== "string" && file.size > 0;
    if (imageRequired || hasImage) {
        const imageError = validateImageFile(file);
        if (imageError) return badRequest(imageError);
    }

    data.description = sanitizeBlogHtml(data.description);
    if (!toPlainExcerpt(data.description) && !data.description.includes("<img")) {
        return badRequest("Blog content is empty after removing unsafe HTML");
    }
    data.contentText = htmlToPlainText(data.description); // for full-text search

    return { data, image: hasImage ? file : null };
}

/** Uploads a thumbnail to ImageKit and returns the fields to store on the blog. */
async function uploadThumbnail(file) {
    const imagekit = getImageKit();
    const uploadResponse = await imagekit.upload({
        file: Buffer.from(await file.arrayBuffer()),
        fileName: `${Date.now()}_${safeFileName(file.name)}`,
        folder: "/blogs",
    });
    return { image: uploadResponse.url, imageFileId: uploadResponse.fileId };
}

/**
 * Deletes a blog's stored thumbnail: from ImageKit when it has a fileId, or from
 * public/ for legacy local images. Never throws: a failed cleanup is only logged.
 */
async function deleteStoredImage({ image, imageFileId }) {
    if (!image) return;
    const isRemoteUrl = image.startsWith("http://") || image.startsWith("https://");

    if (isRemoteUrl && imageFileId) {
        try {
            await getImageKit().deleteFile(imageFileId);
        } catch (error) {
            console.error("ImageKit cleanup failed for", imageFileId, "-", error.message);
        }
    } else if (!isRemoteUrl) {
        // basename() keeps the path inside public/ whatever is stored in the database.
        const imagePath = path.join(process.cwd(), "public", path.basename(image));
        try {
            await unlink(imagePath);
        } catch (error) {
            if (error.code !== "ENOENT") {
                console.error("Local thumbnail cleanup failed:", error);
            }
        }
    }
}

// API endpoint for fetching blogs
//   GET /api/blog              published posts (everyone), newest first
//   GET /api/blog?all=1        all posts including drafts (admin only)
//       list options: &page=1 &limit=9 (max 50) &category=Startup &tag=react
//                     &q=search+words   (full-text search, best matches first)
//       list response: { blogs, page, limit, total, totalPages }  (blogs carry an excerpt, not the full body)
//   GET /api/blog?id=<id>      one post by id
//   GET /api/blog?slug=<slug>  one post by slug
// Drafts are returned only to a logged-in admin (so they can preview them);
// everyone else gets 404, as if the post did not exist.
export async function GET(request) {
    try {
        const params = request.nextUrl.searchParams;
        const blogId = params.get('id');
        const slug = params.get('slug');
        const wantsAll = params.get('all') === '1';
        const isAdmin = Boolean(await verifyAdminSession(request));

        if (blogId || slug) {
            if (blogId && !mongoose.isValidObjectId(blogId)) {
                return NextResponse.json({ error: "Invalid blog ID" }, { status: 400 });
            }
            // Admins read straight from the database (they may be previewing a draft);
            // everyone else gets the cached published copy when looking up by slug.
            let blog;
            if (isAdmin) blog = await findBlog({ id: blogId, slug, includeDrafts: true });
            else if (blogId) blog = await findBlog({ id: blogId });
            else blog = await getPublishedBlogBySlug(slug.toLowerCase().trim());

            if (!blog) {
                return NextResponse.json({ error: "Blog not found" }, { status: 404 });
            }
            return NextResponse.json(blog);
        }

        if (wantsAll && !isAdmin) {
            return unauthorizedResponse("Admin authentication required to list drafts");
        }

        // Paging and category filter run in the database, not in the browser.
        const page = parsePositiveInt(params.get('page'), 1);
        const limit = Math.min(parsePositiveInt(params.get('limit'), DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
        let category = params.get('category');
        if (category === "All") category = null;
        if (category && !BLOG_CATEGORIES.includes(category)) {
            return NextResponse.json({ error: `Unknown category: ${category}` }, { status: 400 });
        }

        const tag = params.get('tag') || null;
        if (tag && !isValidTag(tag)) {
            return NextResponse.json({ error: "Invalid tag" }, { status: 400 });
        }
        const query = (params.get('q') || '').trim().slice(0, MAX_SEARCH_LENGTH) || null;

        // Searches aren't cached: every query is different, so caching them would only fill the cache.
        const result = wantsAll || query
            ? await findBlogPage({ includeDrafts: wantsAll, category, tag, query, page, limit })
            : await getPublishedBlogPage({ category, tag, page, limit });
        return NextResponse.json(result);
    } catch (error) {
        console.error("GET /api/blog error:", error);
        return NextResponse.json({ error: "Failed to load blogs" }, { status: 500 });
    }
}

// API endpoint for uploading blogs
export async function POST(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to create blogs");
    }

    try {
        const parsed = await parseBlogForm(request, { imageRequired: true, defaultStatus: "draft" });
        if (parsed.response) return parsed.response;
        const { data, image } = parsed;

        await ConnectDB();
        const uploaded = await uploadThumbnail(image);

        try {
            // Pick a free slug. If another post grabbed the same slug in the meantime,
            // the unique index rejects ours (11000) and we try once more.
            for (let attempt = 1; ; attempt++) {
                try {
                    const slug = await generateUniqueSlug(BlogModel, data.title);
                    await BlogModel.create({ ...data, ...uploaded, slug });
                    break;
                } catch (error) {
                    if (error.code !== 11000 || attempt >= 2) throw error;
                }
            }
        } catch (error) {
            // The post was not saved, so don't leave its image behind in ImageKit.
            await deleteStoredImage(uploaded);
            throw error;
        }
        revalidateBlogs();

        return NextResponse.json({
            success: true,
            message: data.status === "published" ? "Blog published" : "Draft saved",
        });
    } catch (error) {
        console.error("POST /api/blog error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to create blog. Please try again." },
            { status: 500 }
        );
    }
}

// API endpoint for editing a blog
//   PUT /api/blog?id=<id>   same FormData as POST; "image" is optional (omit to keep the current one),
//                           "status" is optional (omit to keep the current one).
// The slug never changes on edit, so links that were already shared keep working.
export async function PUT(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to edit blogs");
    }

    try {
        const id = request.nextUrl.searchParams.get('id');
        if (!id || !mongoose.isValidObjectId(id)) {
            return NextResponse.json({ success: false, message: "A valid blog ID is required" }, { status: 400 });
        }

        const parsed = await parseBlogForm(request, { imageRequired: false, defaultStatus: null });
        if (parsed.response) return parsed.response;
        const { data, image } = parsed;

        await ConnectDB();
        const existing = await BlogModel.findById(id).lean();
        if (!existing) {
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }

        // Upload the new image first; the old one is deleted only after the post is saved,
        // so the post never points at a missing image.
        const uploaded = image ? await uploadThumbnail(image) : null;

        let updated;
        try {
            updated = await BlogModel.findByIdAndUpdate(
                id,
                { $set: { ...data, ...(uploaded ?? {}) } },
                { new: true, runValidators: true }
            ).lean();
        } catch (error) {
            if (uploaded) await deleteStoredImage(uploaded);
            throw error;
        }

        if (!updated) {
            // Deleted by someone else while we were uploading.
            if (uploaded) await deleteStoredImage(uploaded);
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }

        revalidateBlogs();
        if (uploaded) await deleteStoredImage(existing);

        return NextResponse.json({
            success: true,
            message: updated.status === "published" ? "Blog updated" : "Draft updated",
            blog: { _id: updated._id, slug: updated.slug, status: updated.status },
        });
    } catch (error) {
        console.error("PUT /api/blog error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to update blog. Please try again." },
            { status: 500 }
        );
    }
}

// API endpoint for publishing / unpublishing a blog
//   PATCH /api/blog?id=<id>   body: { "status": "draft" | "published" }
export async function PATCH(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to change blog status");
    }

    try {
        const id = request.nextUrl.searchParams.get('id');
        if (!id || !mongoose.isValidObjectId(id)) {
            return NextResponse.json({ success: false, message: "A valid blog ID is required" }, { status: 400 });
        }

        let body;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json({ success: false, message: "Invalid request body" }, { status: 400 });
        }

        const status = body?.status;
        if (!BLOG_STATUSES.includes(status)) {
            return NextResponse.json(
                { success: false, message: `Status must be one of: ${BLOG_STATUSES.join(", ")}` },
                { status: 400 }
            );
        }

        await ConnectDB();
        const blog = await BlogModel.findByIdAndUpdate(
            id,
            { $set: { status } },
            { new: true, runValidators: true, projection: { _id: 1, status: 1 } }
        );
        if (!blog) {
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }
        revalidateBlogs();

        return NextResponse.json({
            success: true,
            message: status === "published" ? "Blog published" : "Blog moved to drafts",
            blog: { _id: blog._id, status: blog.status },
        });
    } catch (error) {
        console.error("PATCH /api/blog error:", error);
        return NextResponse.json({ success: false, message: "Failed to update blog status" }, { status: 500 });
    }
}

// API endpoint for deleting blogs
export async function DELETE(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to delete blogs");
    }

    try {
        const id = request.nextUrl.searchParams.get('id');

        if (!id) {
            return NextResponse.json({ error: "Blog ID is required" }, { status: 400 });
        }
        if (!mongoose.isValidObjectId(id)) {
            return NextResponse.json({ error: "Invalid blog ID" }, { status: 400 });
        }

        await ConnectDB();
        const blog = await BlogModel.findByIdAndDelete(id);

        if (!blog) {
            return NextResponse.json({ error: "Blog not found" }, { status: 404 });
        }

        revalidateBlogs();
        await deleteStoredImage(blog);

        return NextResponse.json({
            success: true,
            message: "Blog deleted successfully",
        });
    } catch (error) {
        console.error("DELETE /api/blog error:", error);
        return NextResponse.json({ error: "Failed to delete blog" }, { status: 500 });
    }
}
