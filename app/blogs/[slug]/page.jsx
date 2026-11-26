import { cookies } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { ConnectDB } from "@/lib/config/db";
import BlogModel from "@/lib/models/BlogModels";
import { verifyToken, COOKIE_NAME } from "@/lib/auth/session";
import BlogPostView from "./BlogPostView";

const OBJECT_ID = /^[a-f0-9]{24}$/i;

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
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;
  return session?.role === "admin" ? blog.slug : null;
}

export default async function Page({ params }) {
  const { slug } = await params;

  if (OBJECT_ID.test(slug)) {
    const realSlug = await findSlugForLegacyId(slug);
    // permanentRedirect works by throwing, so it must not run inside a try/catch.
    if (realSlug) permanentRedirect(`/blogs/${realSlug}`);
  }

  return <BlogPostView slug={slug} />;
}
