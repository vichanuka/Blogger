import ListingLayout, { parsePageParam } from "@/Components/ListingLayout";
import TagList from "@/Components/TagList";
import { MAX_SEARCH_LENGTH, getPublishedTags, searchPublishedBlogs, publishDueBlogsAfterResponse } from "@/lib/blogs";

// /search?q=react&page=2

const EMPTY_RESULT = { blogs: [], page: 1, totalPages: 1, total: 0 };

function readQuery(value) {
  return `${(Array.isArray(value) ? value[0] : value) ?? ""}`.trim().slice(0, MAX_SEARCH_LENGTH);
}

export async function generateMetadata({ searchParams }) {
  const q = readQuery((await searchParams).q);
  return {
    title: q ? `Search: ${q}` : "Search",
    // Result pages for arbitrary words shouldn't end up in search engines.
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }) {
  publishDueBlogsAfterResponse(); // scheduled posts that are due go live after this response
  const params = await searchParams;
  const q = readQuery(params.q);
  const page = parsePageParam(params.page);

  const [result, tags] = await Promise.all([
    q ? searchPublishedBlogs({ query: q, page }) : EMPTY_RESULT,
    getPublishedTags(),
  ]);

  let subtitle = "Type a few words to find posts by title, tag or content.";
  if (q) subtitle = result.total === 0 ? `No posts match “${q}”.` : `${result.total} ${result.total === 1 ? "result" : "results"} for “${q}”`;

  return (
    <ListingLayout
      eyebrow="Search"
      title={q || "Search posts"}
      subtitle={subtitle}
      result={result}
      basePath="/search"
      params={{ q }}
      searchValue={q}
      emptyMessage={q ? "Try different or fewer words, or browse a tag below." : ""}
    >
      {(!q || result.total === 0) && tags.length > 0 && (
        <div className="flex flex-col items-center gap-3 mb-12">
          <p className="text-sm text-gray-600">Popular tags</p>
          <TagList tags={tags.slice(0, 20).map((t) => t.tag)} className="justify-center" />
        </div>
      )}
    </ListingLayout>
  );
}
