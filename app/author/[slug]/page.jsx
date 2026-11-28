import Image from "next/image";
import { notFound } from "next/navigation";
import ListingLayout, { countLabel, parsePageParam } from "@/Components/ListingLayout";
import { getAuthorBySlug } from "@/lib/authors";
import { getPublishedBlogPage, publishDueBlogsAfterResponse } from "@/lib/blogs";
import { RSS_ALTERNATE_TYPES } from "@/lib/site";
import { toPlainExcerpt } from "@/lib/sanitize";

// /author/jane-doe, /author/jane-doe?page=2

export async function generateMetadata({ params, searchParams }) {
  const author = await getAuthorBySlug((await params).slug);
  if (!author) return { title: "Author not found" };
  const page = parsePageParam((await searchParams).page);
  return {
    title: page > 1 ? `${author.name} (page ${page})` : author.name,
    description: author.bio ? toPlainExcerpt(author.bio, 160) : `Posts by ${author.name}.`,
    alternates: {
      canonical: `/author/${author.slug}${page > 1 ? `?page=${page}` : ""}`,
      types: RSS_ALTERNATE_TYPES,
    },
    openGraph: { type: "profile", title: author.name },
  };
}

export default async function AuthorPage({ params, searchParams }) {
  publishDueBlogsAfterResponse(); // scheduled posts that are due go live after this response
  const author = await getAuthorBySlug((await params).slug);
  if (!author) notFound();

  const page = parsePageParam((await searchParams).page);
  const result = await getPublishedBlogPage({ authorId: author._id, page });
  if (page > result.totalPages) notFound();

  return (
    <ListingLayout
      eyebrow="Author"
      title={author.name}
      subtitle={countLabel(result.total)}
      result={result}
      basePath={`/author/${author.slug}`}
      emptyMessage={`${author.name} hasn't published anything yet.`}
    >
      <div className="flex flex-col items-center text-center gap-4 mb-12 -mt-4">
        <Image src={author.avatar} alt="" width={96} height={96} className="rounded-full w-24 h-24 object-cover border-2 border-ink shadow-hard-sm" />
        {author.bio && <p className="max-w-[600px] text-muted">{author.bio}</p>}
      </div>
    </ListingLayout>
  );
}
