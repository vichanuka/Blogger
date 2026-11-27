import { assets } from "@/Assets/assets";
import Footer from "@/Components/Footer";
import Image from "next/image";
import Link from "next/link";

/**
 * Renders one blog post. Server component: the post arrives already loaded (and its HTML
 * sanitized) from page.jsx, so the full article is in the HTML that search engines and
 * link previews receive.
 */
const BlogPostView = ({ blog, isDraftPreview = false }) => {
  return (
    <>
      {isDraftPreview && (
        <div className="bg-yellow-300 text-black text-center text-sm font-medium py-2 px-4">
          Draft preview. Only admins can see this post until it is published.
        </div>
      )}
      <div className="bg-gray-200 py-5 px-5 md:px-12 lg:px-28">
        <div className="flex justify-between items-center">
          <Link href={'/'}>
            <Image src={assets.logo} alt="Blogger home" width={180} height={50} className="w-[130px] sm:w-auto" />
          </Link>
          <button className="flex items-center gap-2 font-medium py-1 px-3 sm:py-3 sm:px-6 border border-black shadow-[-7px_7px_0px_#000000]">
            Get started<Image src={assets.arrow} alt="" /></button>
        </div>
        <div className="text-center my-24">
          <h1 className="text-2xl sm:text-5xl font-semibold max-w-[700px] mx-auto">{blog.title}</h1>
          <Image src={blog.authorImg || blog.author_img || assets.profile_icon} alt="" width={60} height={60} className="mx-auto mt-6 border border-white rounded-full" />
          <p className="mt-1 pb-2 text-lg max-w-[740px] mx-auto">{blog.author}</p>
        </div>
      </div>
      <article className="mx-5 max-w-[800px] md:mx-auto mt-[-100px] mb-10">
        {blog.image && <Image src={blog.image} alt={blog.title} width={1280} height={720} priority className="border-4 border-white" />}
        {/* Sanitized on the server (lib/blogs.js) before it gets here. */}
        <div className="blog-content" dangerouslySetInnerHTML={{ __html: blog.description }}></div>

        <div className="my-24">
          <p className="text-black font-semibold my-4">Share this article on social media</p>
          <div className="flex gap-3">
            <Image src={assets.facebook_icon} alt="" width={50} />
            <Image src={assets.googleplus_icon} alt="" width={50} />
            <Image src={assets.twitter_icon} alt="" width={50} />
          </div>
        </div>
      </article>
      <Footer />
    </>
  );
};

export default BlogPostView;
