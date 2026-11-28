import { assets } from "@/Assets/assets";
import { formatDate, formatReadingTime } from "@/lib/format";
import Image from "next/image";
import Link from "next/link";
import React from "react";
import CategoryChip from "./CategoryChip";

/** A post card. Cards in a grid row share the same height; "Read more" stays at the bottom. */
const BlogItem = ({ title, excerpt, category, image, slug, date, readingMinutes, author, authorImg }) => {
  const meta = [formatDate(date), readingMinutes ? formatReadingTime(readingMinutes) : ""].filter(Boolean).join(" · ");

  return (
    <article className="group flex flex-col h-full bg-white border border-ink rounded-lg overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-hard">
      <Link href={`/blogs/${slug}`} className="block aspect-[16/10] overflow-hidden border-b border-ink" tabIndex={-1} aria-hidden="true">
        <Image
          src={image}
          alt=""
          width={640}
          height={400}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <CategoryChip category={category} />
          {meta && <span className="text-xs text-muted whitespace-nowrap">{meta}</span>}
        </div>
        <h3 className="mb-2 text-xl font-semibold leading-snug">
          <Link href={`/blogs/${slug}`} className="hover:underline decoration-accent decoration-4 underline-offset-2">
            {title}
          </Link>
        </h3>
        {/* Plain text from the server; rendered as text, never as HTML. */}
        <p className="mb-5 text-sm text-muted line-clamp-3">{excerpt}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4 border-t border-dashed border-ink/30">
          {author ? (
            <span className="flex items-center gap-2 text-sm min-w-0">
              <Image src={authorImg || assets.profile_icon} alt="" width={28} height={28} className="w-7 h-7 rounded-full object-cover border border-ink" />
              <span className="truncate">{author}</span>
            </span>
          ) : <span />}
          <Link href={`/blogs/${slug}`} className="inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
            Read more <Image src={assets.arrow} alt="" width={12} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
};

export default BlogItem;
