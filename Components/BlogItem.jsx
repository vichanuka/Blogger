import { assets } from "@/Assets/assets";
import { categorySlug } from "@/lib/categories";
import { formatDate, formatReadingTime } from "@/lib/format";
import Image from "next/image";
import Link from "next/link";
import React from "react";

const BlogItem = ({ title, excerpt, category, image, slug, date, readingMinutes }) => {
  const meta = [formatDate(date), readingMinutes ? formatReadingTime(readingMinutes) : ""].filter(Boolean).join(" · ");

  return (
    <div className="max-w-[330px] sm:max-w-[300px] bg-white border border-black hover:shadow-[-7px_7px_0px_#000000]">
      <Link href={`/blogs/${slug}`}>
        <Image src={image} alt={title} width={400} height={400} className="border-b border-black"/>
      </Link>
      <Link href={`/category/${categorySlug(category)}`} className="ml-5 mt-5 px-1 inline-block bg-black text-white text-sm hover:bg-gray-700">
        {category}
      </Link>
      <div className="p-5">
        <h5 className="mb-2 text-lg font-medium tracking-tight text-gray-900">
          <Link href={`/blogs/${slug}`} className="hover:underline">{title}</Link>
        </h5>
        {meta && <p className="mb-2 text-xs text-gray-500">{meta}</p>}
        {/* Plain text from the server; rendered as text, never as HTML. */}
        <p className="mb-3 text-sm tracking-tight text-gray-700">{excerpt}</p>
        <Link href={`/blogs/${slug}`} className="inline-flex items-center py-2 font-semibold text-center">
          Read More <Image src={assets.arrow} alt="" width={12} className="ml-2"/>
        </Link>
      </div>
    </div>
  );
};

export default BlogItem;
