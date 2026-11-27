import { notFound } from "next/navigation";
import ListingLayout, { countLabel, parsePageParam } from "@/Components/ListingLayout";
import { getPublishedBlogPage, publishDueBlogsAfterResponse } from "@/lib/blogs";
import { isValidTag } from "@/lib/tags";
import { RSS_ALTERNATE_TYPES } from "@/lib/site";

// /tag/react, /tag/react?page=2

export async function generateMetadata({ params, searchParams }) {
  const { tag } = await params;
  if (!isValidTag(tag)) return { title: "Tag not found" };
  const page = parsePageParam((await searchParams).page);
  return {
    title: page > 1 ? `#${tag} (page ${page})` : `#${tag}`,
    description: `Posts tagged ${tag}.`,
    alternates: { canonical: `/tag/${tag}${page > 1 ? `?page=${page}` : ""}`, types: RSS_ALTERNATE_TYPES },
  };
}

export default async function TagPage({ params, searchParams }) {
  publishDueBlogsAfterResponse(); // scheduled posts that are due go live after this response
  const { tag } = await params;
  if (!isValidTag(tag)) notFound();

  const page = parsePageParam((await searchParams).page);
  const result = await getPublishedBlogPage({ tag, page });
  // A tag no published post uses doesn't exist as far as readers are concerned.
  if (result.total === 0 || page > result.totalPages) notFound();

  return (
    <ListingLayout
      eyebrow="Tag"
      title={`#${tag}`}
      subtitle={countLabel(result.total)}
      result={result}
      basePath={`/tag/${tag}`}
    />
  );
}
