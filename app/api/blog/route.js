import { ConnectDB } from "@/lib/config/db";
import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import mongoose from "mongoose";
import BlogModel, { BLOG_STATUSES } from "@/lib/models/BlogModels";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { getImageKit } from "@/lib/config/imagekit";
import { sanitizeBlogHtml, toPlainExcerpt } from "@/lib/sanitize";
import { validateBlogFields, validateImageFile } from "@/lib/validation";
import { generateUniqueSlug } from "@/lib/slug";

// Strip anything that is not a plain letter, digit, dot, dash or underscore from
// uploaded file names before they are used as the ImageKit file name.
function safeFileName(name) {
    const cleaned = `${name}`.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
    return cleaned || "image";
}

// API endpoint for fetching blogs
//   GET /api/blog              published posts (everyone)
//   GET /api/blog?all=1        all posts including drafts (admin only)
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
            let filter;
            if (blogId) {
                if (!mongoose.isValidObjectId(blogId)) {
                    return NextResponse.json({ error: "Invalid blog ID" }, { status: 400 });
                }
                filter = { _id: blogId };
            } else {
                filter = { slug: slug.toLowerCase().trim() };
            }
            if (!isAdmin) filter.status = "published";

            await ConnectDB();
            const blog = await BlogModel.findOne(filter).lean();
            if (!blog) {
                return NextResponse.json({ error: "Blog not found" }, { status: 404 });
            }
            // Sanitize on the way out too, so posts saved before sanitizing existed are safe.
            return NextResponse.json({ ...blog, description: sanitizeBlogHtml(blog.description) });
        }

        if (wantsAll && !isAdmin) {
            return unauthorizedResponse("Admin authentication required to list drafts");
        }

        await ConnectDB();
        const listFilter = wantsAll ? {} : { status: "published" };
        const blogs = await BlogModel.find(listFilter).sort({ date: -1 }).lean();
        return NextResponse.json({
            blogs: blogs.map((blog) => ({
                ...blog,
                description: sanitizeBlogHtml(blog.description),
                excerpt: toPlainExcerpt(blog.description),
            })),
        });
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
        let formData;
        try {
            formData = await request.formData();
        } catch {
            return NextResponse.json({ success: false, message: "Invalid form data" }, { status: 400 });
        }

        const { data, error } = validateBlogFields(formData);
        if (error) {
            return NextResponse.json({ success: false, message: error }, { status: 400 });
        }

        const image = formData.get('image');
        const imageError = validateImageFile(image);
        if (imageError) {
            return NextResponse.json({ success: false, message: imageError }, { status: 400 });
        }

        const description = sanitizeBlogHtml(data.description);
        if (!toPlainExcerpt(description) && !description.includes("<img")) {
            return NextResponse.json(
                { success: false, message: "Blog content is empty after removing unsafe HTML" },
                { status: 400 }
            );
        }

        await ConnectDB();

        // Upload image to ImageKit
        const buffer = Buffer.from(await image.arrayBuffer());
        const imagekit = getImageKit();
        const uploadResponse = await imagekit.upload({
            file: buffer,
            fileName: `${Date.now()}_${safeFileName(image.name)}`,
            folder: "/blogs",
        });

        const blogData = {
            ...data,
            description,
            image: uploadResponse.url,
            imageFileId: uploadResponse.fileId,
        };

        // Pick a free slug. If another post grabbed the same slug in the meantime,
        // the unique index rejects ours (11000) and we try once more.
        for (let attempt = 1; ; attempt++) {
            try {
                const slug = await generateUniqueSlug(BlogModel, data.title);
                await BlogModel.create({ ...blogData, slug });
                break;
            } catch (error) {
                if (error.code !== 11000 || attempt >= 2) throw error;
            }
        }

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

        // Clean up the image
        if (blog.image) {
            const isRemoteUrl = blog.image.startsWith("http://") || blog.image.startsWith("https://");

            if (isRemoteUrl && blog.imageFileId) {
                // ImageKit image — delete from ImageKit using fileId
                try {
                    const imagekit = getImageKit();
                    await imagekit.deleteFile(blog.imageFileId);
                } catch (error) {
                    console.error("Blog deleted, but ImageKit cleanup failed:", error.message);
                }
            } else if (!isRemoteUrl) {
                // Legacy local image — delete from public/ directory
                const imagePath = path.join(process.cwd(), "public", path.basename(blog.image));
                try {
                    await unlink(imagePath);
                } catch (error) {
                    if (error.code !== "ENOENT") {
                        console.error("Blog deleted, but local thumbnail cleanup failed:", error);
                    }
                }
            }
        }

        return NextResponse.json({
            success: true,
            message: "Blog deleted successfully",
        });
    } catch (error) {
        console.error("DELETE /api/blog error:", error);
        return NextResponse.json({ error: "Failed to delete blog" }, { status: 500 });
    }
}
