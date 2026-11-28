import { ConnectDB } from "@/lib/config/db";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import BlogModel, { BLOG_STATUSES } from "@/lib/models/BlogModels";
import AuthorModel from "@/lib/models/AuthorModel";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { ImageUploadError, deleteStoredImage, uploadImage } from "@/lib/images";
import { htmlToPlainText, sanitizeBlogHtml, toPlainExcerpt } from "@/lib/sanitize";
import { isValidTag } from "@/lib/tags";
import { validateBlogFields, validateImageFile, validateSchedule, readImageFile, BLOG_CATEGORIES } from "@/lib/validation";
import { generateUniqueSlug } from "@/lib/slug";
import {
    ADMIN_SORTS,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
    MAX_SEARCH_LENGTH,
    findBlog,
    findBlogPage,
    getPublishedBlogBySlug,
    getPublishedBlogPage,
    publishDueBlogs,
    publishDueBlogsAfterResponse,
    revalidateBlogs,
} from "@/lib/blogs";

function parsePositiveInt(value, fallback) {
    const n = Number.parseInt(value, 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
}

function badRequest(message) {
    return { response: NextResponse.json({ success: false, message }, { status: 400 }) };
}

/** The toast shown after a save, by the status the post ended up with. */
function savedMessage(status, { created = false } = {}) {
    if (status === "published") return created ? "Blog published" : "Blog updated";
    if (status === "scheduled") return "Blog scheduled";
    return created ? "Draft saved" : "Draft updated";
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

    const image = readImageFile(formData, 'image');
    if (imageRequired || image) {
        const imageError = validateImageFile(image, "Thumbnail");
        if (imageError) return badRequest(imageError);
    }

    data.description = sanitizeBlogHtml(data.description);
    if (!toPlainExcerpt(data.description) && !data.description.includes("<img")) {
        return badRequest("Blog content is empty after removing unsafe HTML");
    }
    data.contentText = htmlToPlainText(data.description); // for full-text search

    // The post stores a copy of the author's name and photo for listings.
    await ConnectDB();
    const author = await AuthorModel.findById(data.authorId, { name: 1, avatar: 1 }).lean();
    if (!author) return badRequest("That author no longer exists. Choose another one.");
    data.author = author.name;
    data.authorImg = author.avatar;

    return { data, image };
}

/** Uploads a thumbnail to ImageKit and returns the fields to store on the blog. */
async function uploadThumbnail(file) {
    const { url, fileId } = await uploadImage(file, "/blogs");
    return { image: url, imageFileId: fileId };
}

/** Deletes a blog's thumbnail (ImageKit, or public/ for legacy local images). */
function deleteThumbnail({ image, imageFileId }) {
    return deleteStoredImage({ url: image, fileId: imageFileId, allowLocal: true });
}

// API endpoint for fetching blogs
//   GET /api/blog              published posts (everyone), newest first
//       list options: &page=1 &limit=9 (max 50) &category=Startup &tag=react &author=<authorId>
//                     &q=search+words   (full-text search, best matches first)
//   GET /api/blog?all=1        all posts including drafts and scheduled ones (admin only)
//       extra options: &status=draft|scheduled|published
//                      &sort=newest|oldest|updated|title|publishAt
//                      &q=text   (title or author name contains the text)
//       list response: { blogs, page, limit, total, totalPages }  (blogs carry an excerpt, not the full body)
//   GET /api/blog?id=<id>      one post by id
//   GET /api/blog?slug=<slug>  one post by slug
// Drafts and scheduled posts are returned only to a logged-in admin (so they can preview them);
// everyone else gets 404, as if the post did not exist.
export async function GET(request) {
    try {
        const params = request.nextUrl.searchParams;
        const blogId = params.get('id');
        const slug = params.get('slug');
        const wantsAll = params.get('all') === '1';
        const isAdmin = Boolean(await verifyAdminSession(request));

        // Admins see statuses as they are right now; for everyone else the check runs after the
        // response is sent.
        if (isAdmin && (wantsAll || blogId || slug)) await publishDueBlogs({ force: true });
        else publishDueBlogsAfterResponse();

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

        // Paging and filters run in the database, not in the browser.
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
        const authorId = params.get('author') || null;
        if (authorId && !mongoose.isValidObjectId(authorId)) {
            return NextResponse.json({ error: "Invalid author" }, { status: 400 });
        }
        const query = (params.get('q') || '').trim().slice(0, MAX_SEARCH_LENGTH) || null;

        if (wantsAll) {
            const status = params.get('status') || null;
            if (status && !BLOG_STATUSES.includes(status)) {
                return NextResponse.json({ error: `Unknown status: ${status}` }, { status: 400 });
            }
            const sort = params.get('sort') || 'newest';
            if (!(sort in ADMIN_SORTS)) {
                return NextResponse.json({ error: `Unknown sort: ${sort}` }, { status: 400 });
            }
            const result = await findBlogPage({
                includeDrafts: true, status, category, tag, authorId, titleSearch: query, sort, page, limit,
            });
            return NextResponse.json(result);
        }

        // Searches aren't cached: every query is different, so caching them would only fill the cache.
        const result = query
            ? await findBlogPage({ category, tag, authorId, query, page, limit })
            : await getPublishedBlogPage({ category, tag, authorId, page, limit });
        return NextResponse.json(result);
    } catch (error) {
        console.error("GET /api/blog error:", error);
        return NextResponse.json({ error: "Failed to load blogs" }, { status: 500 });
    }
}

// API endpoint for uploading blogs
//   FormData: title, description, category, author_id, tags, status (draft | scheduled | published),
//             publish_at (ISO date, required when status is "scheduled"), image
export async function POST(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to create blogs");
    }

    try {
        const parsed = await parseBlogForm(request, { imageRequired: true, defaultStatus: "draft" });
        if (parsed.response) return parsed.response;
        const { data, image } = parsed;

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
            await deleteThumbnail(uploaded);
            throw error;
        }
        revalidateBlogs();

        return NextResponse.json({ success: true, message: savedMessage(data.status, { created: true }) });
    } catch (error) {
        console.error("POST /api/blog error:", error);
        if (error instanceof ImageUploadError) {
            return NextResponse.json({ success: false, message: error.message }, { status: 502 });
        }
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

        const existing = await BlogModel.findById(id).lean();
        if (!existing) {
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }
        // "Publish now" on a scheduled post: it is published today, not on the day it was written.
        if (existing.status === "scheduled" && data.status === "published") data.date = new Date();

        // Upload the new image first; the old one is deleted only after the post is saved,
        // so the post never points at a missing image.
        const uploaded = image ? await uploadThumbnail(image) : null;

        let updated;
        try {
            updated = await BlogModel.findByIdAndUpdate(
                id,
                { $set: { ...data, ...(uploaded ?? {}) } },
                { returnDocument: "after", runValidators: true }
            ).lean();
        } catch (error) {
            if (uploaded) await deleteThumbnail(uploaded);
            throw error;
        }

        if (!updated) {
            // Deleted by someone else while we were uploading.
            if (uploaded) await deleteThumbnail(uploaded);
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }

        revalidateBlogs();
        if (uploaded) await deleteThumbnail(existing);

        return NextResponse.json({
            success: true,
            message: savedMessage(updated.status),
            blog: { _id: updated._id, slug: updated.slug, status: updated.status, publishAt: updated.publishAt },
        });
    } catch (error) {
        console.error("PUT /api/blog error:", error);
        if (error instanceof ImageUploadError) {
            return NextResponse.json({ success: false, message: error.message }, { status: 502 });
        }
        return NextResponse.json(
            { success: false, message: "Failed to update blog. Please try again." },
            { status: 500 }
        );
    }
}

// API endpoint for changing a blog's status
//   PATCH /api/blog?id=<id>   body: { "status": "draft" | "published" }
//                             or    { "status": "scheduled", "publishAt": "<ISO date>" }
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
        const changes = { status, publishAt: null };
        if (status === "scheduled") {
            const { publishAt, error } = validateSchedule(body?.publishAt);
            if (error) return NextResponse.json({ success: false, message: error }, { status: 400 });
            changes.publishAt = publishAt;
        }

        await ConnectDB();
        const existing = await BlogModel.findById(id, { status: 1 }).lean();
        if (!existing) {
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }
        if (existing.status === "scheduled" && status === "published") changes.date = new Date();

        const blog = await BlogModel.findByIdAndUpdate(
            id,
            { $set: changes },
            { returnDocument: "after", runValidators: true, projection: { _id: 1, status: 1, publishAt: 1, date: 1 } }
        ).lean();
        if (!blog) {
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }
        revalidateBlogs();

        const messages = { published: "Blog published", scheduled: "Blog scheduled", draft: "Blog moved to drafts" };
        return NextResponse.json({
            success: true,
            message: messages[status],
            blog: { _id: blog._id, status: blog.status, publishAt: blog.publishAt, date: blog.date },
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
        await deleteThumbnail(blog);

        return NextResponse.json({
            success: true,
            message: "Blog deleted successfully",
        });
    } catch (error) {
        console.error("DELETE /api/blog error:", error);
        return NextResponse.json({ error: "Failed to delete blog" }, { status: 500 });
    }
}
