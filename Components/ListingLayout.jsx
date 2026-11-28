import Footer from "./Footer";
import Pagination from "./Pagination";
import PostGrid from "./PostGrid";
import TopBar from "./TopBar";

/**
 * Page frame for post listings (category, tag, search): top bar, heading, cards, pagination.
 *   eyebrow       small label above the title, e.g. "Category"
 *   result        { blogs, page, totalPages } from lib/blogs.js
 *   basePath      path for pagination links; params: extra query params to keep
 *   children      optional content between the heading and the cards
 */
const ListingLayout = ({
  eyebrow,
  title,
  subtitle,
  result,
  basePath,
  params,
  searchValue,
  emptyMessage,
  children,
}) => {
  return (
    <>
      <div className="pt-5 px-5">
        <TopBar searchValue={searchValue} />
        <div className="text-center my-12 sm:my-16">
          {eyebrow && (
            <p className="inline-block text-xs font-bold uppercase tracking-widest border border-ink rounded-full px-3 py-1 bg-accent mb-5">
              {eyebrow}
            </p>
          )}
          <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight break-words">{title}</h1>
          {subtitle && <p className="mt-4 text-muted">{subtitle}</p>}
        </div>
        {children}
      </div>
      <main className="px-5">
        <PostGrid blogs={result.blogs} emptyMessage={emptyMessage} />
        <Pagination page={result.page} totalPages={result.totalPages} basePath={basePath} params={params} />
      </main>
      <Footer />
    </>
  );
};

export default ListingLayout;

/** Reads ?page= as a positive whole number, defaulting to 1. */
export function parsePageParam(value) {
  const n = Number.parseInt(Array.isArray(value) ? value[0] : value, 10);
  return Number.isFinite(n) && n > 0 && n <= 10_000 ? n : 1;
}

/** "1 post" / "12 posts" */
export function countLabel(total) {
  return `${total} ${total === 1 ? "post" : "posts"}`;
}
