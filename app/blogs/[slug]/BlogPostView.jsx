import { assets } from "@/Assets/assets";
import Footer from "@/Components/Footer";
import PostGrid from "@/Components/PostGrid";
import ShareButtons from "@/Components/ShareButtons";
import TagList from "@/Components/TagList";
import TopBar from "@/Components/TopBar";
import { categorySlug } from "@/lib/categories";
import { formatDate, formatDateTime, formatReadingTime } from "@/lib/format";
import { getSiteUrl } from "@/lib/site";
import Image from "next/image";
import Link from "next/link";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Renders one blog post. Server component: the post arrives already loaded (and its HTML
 * sanitized) from page.jsx, so the full article is in the HTML that search engines and
 * link previews receive.
 *   related   up to 3 related posts (list items)
 *   adjacent  { older, newer }: the previous / next published post ({ title, slug }) or null
 *   author    the post's author ({ name, slug, bio, avatar }) or null for posts without one
 */
const BlogPostView = ({ blog, isDraftPreview = false, related = [], adjacent = {}, author = null }) => {
  const shareUrl = `${getSiteUrl()}/blogs/${blog.slug}`;
  // Only mention an update when it came at least a day after the post was first published.
  const showUpdated =
    blog.updatedAt && blog.date && new Date(blog.updatedAt) - new Date(blog.date) > DAY_MS;

  return (
    <>
      {isDraftPreview && (
        <div className="bg-yellow-300 text-black text-center text-sm font-medium py-2 px-4">
          {blog.status === "scheduled" && blog.publishAt
            ? `Scheduled preview. Only admins can see this post until it goes live on ${formatDateTime(blog.publishAt)}.`
            : "Draft preview. Only admins can see this post until it is published."}
        </div>
      )}
      <div className="bg-gray-200 py-5 px-5 md:px-12 lg:px-28">
        <TopBar />
        <div className="text-center my-24">
          <Link
            href={`/category/${categorySlug(blog.category)}`}
            className="inline-block mb-4 px-2 bg-black text-white text-sm hover:bg-gray-700"
          >
            {blog.category}
          </Link>
          <h1 className="text-2xl sm:text-5xl font-semibold max-w-[700px] mx-auto">{blog.title}</h1>
          <Image src={blog.authorImg || blog.author_img || assets.profile_icon} alt="" width={60} height={60} className="mx-auto mt-6 border border-white rounded-full w-[60px] h-[60px] object-cover" />
          <p className="mt-1 text-lg max-w-[740px] mx-auto">
            {author ? <Link href={`/author/${author.slug}`} rel="author" className="hover:underline">{author.name}</Link> : blog.author}
          </p>
          <p className="mt-1 pb-2 text-sm text-gray-600">
            {blog.date && <time dateTime={blog.date}>{formatDate(blog.date)}</time>}
            {blog.date && " · "}
            {formatReadingTime(blog.readingMinutes)}
            {showUpdated && (
              <>
                {" · Updated "}
                <time dateTime={blog.updatedAt}>{formatDate(blog.updatedAt)}</time>
              </>
            )}
          </p>
        </div>
      </div>
      <article className="mx-5 max-w-[800px] md:mx-auto mt-[-100px] mb-10">
        {blog.image && <Image src={blog.image} alt={blog.title} width={1280} height={720} priority className="border-4 border-white" />}
        {/* Sanitized on the server (lib/blogs.js) before it gets here. */}
        <div className="blog-content" dangerouslySetInnerHTML={{ __html: blog.description }}></div>

        <TagList tags={blog.tags} className="mt-10" />

        {author?.bio && (
          <aside aria-label="About the author" className="mt-12 flex gap-4 items-start border border-black p-5">
            <Image src={author.avatar || assets.profile_icon} alt="" width={64} height={64} className="rounded-full w-16 h-16 object-cover shrink-0" />
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-500">About the author</p>
              <Link href={`/author/${author.slug}`} rel="author" className="font-semibold hover:underline">{author.name}</Link>
              <p className="text-gray-700 mt-1">{author.bio}</p>
            </div>
          </aside>
        )}

        {/* Nothing to share while it's an unpublished draft. */}
        {!isDraftPreview && (
          <div className="mt-16 mb-12">
            <p className="text-black font-semibold my-4">Share this article</p>
            <ShareButtons url={shareUrl} title={blog.title} />
          </div>
        )}

        {(adjacent.older || adjacent.newer) && (
          <nav aria-label="More posts" className="grid sm:grid-cols-2 gap-4 border-t border-black pt-8 mb-16">
            {adjacent.older ? (
              <Link href={`/blogs/${adjacent.older.slug}`} rel="prev" className="border border-black p-4 hover:shadow-[-5px_5px_0px_#000000]">
                <span className="block text-xs text-gray-500 mb-1">← Previous post</span>
                <span className="font-medium">{adjacent.older.title}</span>
              </Link>
            ) : <span className="hidden sm:block" />}
            {adjacent.newer && (
              <Link href={`/blogs/${adjacent.newer.slug}`} rel="next" className="border border-black p-4 text-right hover:shadow-[-5px_5px_0px_#000000]">
                <span className="block text-xs text-gray-500 mb-1">Next post →</span>
                <span className="font-medium">{adjacent.newer.title}</span>
              </Link>
            )}
          </nav>
        )}
      </article>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="px-5 md:px-12 lg:px-28 mb-16">
          <h2 id="related-heading" className="text-2xl font-semibold text-center mb-10">Related posts</h2>
          <PostGrid blogs={related} />
        </section>
      )}
      <Footer />
    </>
  );
};

export default BlogPostView;
