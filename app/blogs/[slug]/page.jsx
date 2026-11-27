import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { ConnectDB } from "@/lib/config/db";
import BlogModel from "@/lib/models/BlogModels";
import { verifyToken, COOKIE_NAME } from "@/lib/auth/session";
import { findBlog, getAdjacentBlogs, getPublishedBlogBySlug, getRelatedBlogs, publishDueBlogsAfterResponse } from "@/lib/blogs";
import { getAuthorById } from "@/lib/authors";
import { toPlainExcerpt } from "@/lib/sanitize";
import { RSS_ALTERNATE_TYPES } from "@/lib/site";
import BlogPostView from "./BlogPostView";

const OBJECT_ID = /^[a-f0-9]{24}$/i;

// Rendered per request, because a logged-in admin can open a draft here to preview it, which needs
// the request's cookies (a statically cached page can't read them). It stays fast: the post data
// itself is cached (lib/blogs.js) and refreshed by every write in /api/blog, so a published post
// doesn't touch the database on each visit.
export const dynamic = "force-dynamic";

async function isAdminRequest() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;
  return session?.role === "admin";
}

/**
 * Finds the post to show for a slug: the cached published copy, or, for a logged-in admin only,
 * a draft (so they can preview it). Cookies are read only when the published lookup misses,
 * so published pages stay static and cacheable.
 * Returns { blog, isDraftPreview } or null.
 */
const loadPost = cache(async (slug) => {
  const published = await getPublishedBlogBySlug(slug.toLowerCase());
  if (published) return { blog: published, isDraftPreview: false };

  if (await isAdminRequest()) {
    const draft = await findBlog({ slug, includeDrafts: true });
    if (draft) return { blog: draft, isDraftPreview: true };
  }
  return null;
});

/**
 * Old links used the database id (/blogs/6aee8f29e1f8f5dcb1f64d66). If the URL holds an id,
 * permanently redirect (308) to the slug URL (/blogs/figma-design), so shared links and
 * search engines move to the new address.
 */
async function findSlugForLegacyId(id) {
  await ConnectDB();
  const blog = await BlogModel.findById(id, { slug: 1, status: 1 }).lean();
  if (!blog?.slug) return null;
  if (blog.status === "published") return blog.slug;

  // Drafts only redirect for admins, so an id doesn't reveal an unpublished slug.
  return (await isAdminRequest()) ? blog.slug : null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (!post) return { title: "Blog not found" };

  const { blog, isDraftPreview } = post;
  const description = toPlainExcerpt(blog.description, 160);
  const url = `/blogs/${blog.slug}`;
  const author = await getAuthorById(blog.authorId);

  return {
    title: blog.title,
    description,
    alternates: { canonical: url, types: RSS_ALTERNATE_TYPES },
    // Never let search engines index a draft preview.
    robots: isDraftPreview ? { index: false, follow: false } : undefined,
    authors: [{ name: blog.author, url: author ? `/author/${author.slug}` : undefined }],
    openGraph: {
      type: "article",
      url,
      title: blog.title,
      description,
      publishedTime: blog.date ?? undefined,
      modifiedTime: blog.updatedAt ?? undefined,
      authors: [blog.author],
      section: blog.category,
      tags: blog.tags,
      images: blog.image ? [{ url: blog.image, alt: blog.title }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: blog.title,
      description,
      images: blog.image ? [blog.image] : undefined,
    },
  };
}

export default async function Page({ params }) {
  const { slug } = await params;
  publishDueBlogsAfterResponse();

  if (OBJECT_ID.test(slug)) {
    const realSlug = await findSlugForLegacyId(slug);
    // permanentRedirect and notFound work by throwing, so they must not run inside a try/catch.
    if (realSlug) permanentRedirect(`/blogs/${realSlug}`);
  }

  const post = await loadPost(slug);
  if (!post) notFound();

  const { blog, isDraftPreview } = post;
  const [related, adjacent, author] = await Promise.all([
    getRelatedBlogs({ id: blog._id, category: blog.category, tags: blog.tags }),
    // A draft isn't part of the published sequence, so it has no previous/next post.
    isDraftPreview ? { older: null, newer: null } : getAdjacentBlogs({ id: blog._id, date: blog.date }),
    getAuthorById(blog.authorId),
  ]);

  return <BlogPostView blog={blog} isDraftPreview={isDraftPreview} related={related} adjacent={adjacent} author={author} />;
}
