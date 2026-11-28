import { assets } from "@/Assets/assets";
import { formatDate, formatReadingTime } from "@/lib/format";
import Image from "next/image";
import Link from "next/link";
import CategoryChip from "./CategoryChip";

/** The newest post, shown large at the top of the home page. `blog` is a list item from lib/blogs.js. */
const FeaturedPost = ({ blog }) => {
  const meta = [formatDate(blog.date), formatReadingTime(blog.readingMinutes)].filter(Boolean).join(" · ");

  return (
    <article className="group grid md:grid-cols-2 bg-white border border-ink rounded-xl overflow-hidden shadow-hard">
      <Link href={`/blogs/${blog.slug}`} className="block aspect-[16/10] md:aspect-auto md:min-h-[340px] overflow-hidden border-b md:border-b-0 md:border-r border-ink" tabIndex={-1} aria-hidden="true">
        <Image
          src={blog.image}
          alt=""
          width={960}
          height={600}
          priority
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-col justify-center gap-4 p-6 sm:p-10">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-widest bg-accent border border-ink rounded-full px-3 py-0.5">Latest</span>
          <CategoryChip category={blog.category} />
        </div>
        <h2 className="text-2xl sm:text-4xl font-semibold leading-tight">
          <Link href={`/blogs/${blog.slug}`} className="hover:underline decoration-accent decoration-4 underline-offset-4">
            {blog.title}
          </Link>
        </h2>
        <p className="text-muted line-clamp-3">{blog.excerpt}</p>
        <div className="flex flex-wrap items-center justify-between gap-4 mt-2">
          <span className="flex items-center gap-3 text-sm">
            <Image src={blog.authorImg || assets.profile_icon} alt="" width={36} height={36} className="w-9 h-9 rounded-full object-cover border border-ink" />
            <span>
              <span className="block font-medium">{blog.author}</span>
              <span className="block text-xs text-muted">{meta}</span>
            </span>
          </span>
          <Link
            href={`/blogs/${blog.slug}`}
            className="inline-flex items-center gap-2 border border-ink rounded-full bg-ink text-paper px-5 py-2 text-sm font-semibold hover:bg-accent hover:text-ink transition-colors"
          >
            Read article <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
};

export default FeaturedPost;
