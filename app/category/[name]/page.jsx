import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import ListingLayout, { countLabel, parsePageParam } from "@/Components/ListingLayout";
import { BLOG_CATEGORIES, categoryFromSlug, categorySlug } from "@/lib/categories";
import { getPublishedBlogPage, publishDueBlogsAfterResponse } from "@/lib/blogs";
import { RSS_ALTERNATE_TYPES } from "@/lib/site";

// /category/technology, /category/technology?page=2

export async function generateMetadata({ params, searchParams }) {
  const category = categoryFromSlug((await params).name);
  if (!category) return { title: "Category not found" };
  const page = parsePageParam((await searchParams).page);
  return {
    title: page > 1 ? `${category} (page ${page})` : category,
    description: `Posts about ${category.toLowerCase()}.`,
    alternates: {
      canonical: `/category/${categorySlug(category)}${page > 1 ? `?page=${page}` : ""}`,
      types: RSS_ALTERNATE_TYPES,
    },
  };
}

export default async function CategoryPage({ params, searchParams }) {
  publishDueBlogsAfterResponse(); // scheduled posts that are due go live after this response
  const { name } = await params;
  const category = categoryFromSlug(name);
  if (!category) notFound();

  const page = parsePageParam((await searchParams).page);
  // One address per category: /category/Technology -> /category/technology.
  if (name !== categorySlug(category)) {
    permanentRedirect(`/category/${categorySlug(category)}${page > 1 ? `?page=${page}` : ""}`);
  }
  const result = await getPublishedBlogPage({ category, page });
  if (page > result.totalPages) notFound();

  const basePath = `/category/${categorySlug(category)}`;
  return (
    <ListingLayout
      eyebrow="Category"
      title={category}
      subtitle={countLabel(result.total)}
      result={result}
      basePath={basePath}
      emptyMessage="No posts in this category yet."
    >
      <nav aria-label="Categories" className="flex flex-wrap justify-center gap-3 mb-12">
        {BLOG_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={`/category/${categorySlug(c)}`}
            aria-current={c === category ? "page" : undefined}
            className={`border border-ink rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${c === category ? "bg-ink text-paper" : "bg-white hover:bg-accent"}`}
          >
            {c}
          </Link>
        ))}
      </nav>
    </ListingLayout>
  );
}
