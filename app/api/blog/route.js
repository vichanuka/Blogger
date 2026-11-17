import { ConnectDB } from "@/lib/config/db";
import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import BlogModel from "@/lib/models/BlogModels";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { getImageKit } from "@/lib/config/imagekit";

// API endpoint for fetching blogs
export async function GET(request) {
    try {
        await ConnectDB();
        const blogId = request.nextUrl.searchParams.get('id');
        if (blogId) {
            try {
                const blog = await BlogModel.findById(blogId);
                if (!blog) {
                    return NextResponse.json({ error: "Blog not found" }, { status: 404 });
                }
                return NextResponse.json(blog);
            } catch (error) {
                return NextResponse.json({ error: "Invalid blog ID" }, { status: 400 });
            }
        }
        const blogs = await BlogModel.find({});

        return NextResponse.json({ blogs });
    } catch (error) {
        console.error("GET /api/blog error:", error.message);
        return NextResponse.json(
            { error: "Database connection failed", details: error.message },
            { status: 500 }
        );
    }
}

// API endpoint for uploading blogs
export async function POST(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to create blogs");
    }

    try {
        await ConnectDB();
        const formData = await request.formData();
        const timestamp = Date.now();

        const image = formData.get('image');
        if (!image || !image.name) {
            return NextResponse.json(
                { success: false, message: "Blog thumbnail image is required" },
                { status: 400 }
            );
        }

        // Upload image to ImageKit
        const imageByteData = await image.arrayBuffer();
        const buffer = Buffer.from(imageByteData);
        const fileName = `${timestamp}_${image.name}`;

        const imagekit = getImageKit();
        const uploadResponse = await imagekit.upload({
            file: buffer,
            fileName: fileName,
            folder: "/blogs",
        });

        const blogData = {
            title: `${formData.get('title')}`,
            description: `${formData.get('description')}`,
            category: `${formData.get('category')}`,
            author: `${formData.get('author')}`,
            image: uploadResponse.url,
            imageFileId: uploadResponse.fileId,
            authorImg: `${formData.get('author_img')}`,
        };

        await BlogModel.create(blogData);
        console.log("Blog saved with ImageKit URL:", uploadResponse.url);

        return NextResponse.json({
            success: true,
            message: "Blog created successfully",
        });
    } catch (error) {
        console.error("POST /api/blog error:", error.message);
        return NextResponse.json(
            { success: false, message: error.message || "Failed to create blog" },
            { status: 500 }
        );
    }
}

// API endpoint for deleting blogs
export async function DELETE(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to delete blogs");
    }

    try {
        await ConnectDB();
        const id = request.nextUrl.searchParams.get('id');

        if (!id) {
            return NextResponse.json({ error: "Blog ID is required" }, { status: 400 });
        }

        let blog;
        try {
            blog = await BlogModel.findById(id);
        } catch {
            return NextResponse.json({ error: "Invalid blog ID" }, { status: 400 });
        }

        if (!blog) {
            return NextResponse.json({ error: "Blog not found" }, { status: 404 });
        }

        await BlogModel.findByIdAndDelete(id);

        // Clean up the image
        if (blog.image) {
            const isRemoteUrl = blog.image.startsWith("http://") || blog.image.startsWith("https://");

            if (isRemoteUrl && blog.imageFileId) {
                // ImageKit image — delete from ImageKit using fileId
                try {
                    const imagekit = getImageKit();
                    await imagekit.deleteFile(blog.imageFileId);
                    console.log("ImageKit file deleted:", blog.imageFileId);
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
        console.error("DELETE /api/blog error:", error.message);
        return NextResponse.json(
            { error: error.message || "Failed to delete blog" },
            { status: 500 }
        );
    }
}
