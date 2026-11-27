import Link from "next/link";

const linkClass = "border border-black px-4 py-2 font-medium bg-white shadow-[-4px_4px_0px_#000000] hover:bg-black hover:text-white";

/**
 * "Newer / Page x of y / Older" links. Real links (not buttons), so search engines can follow
 * them to every page.
 *   basePath  e.g. "/tag/react"
 *   params    other query params to keep, e.g. { q: "react" }
 */
const Pagination = ({ page, totalPages, basePath, params = {} }) => {
  if (totalPages <= 1) return null;

  const hrefFor = (n) => {
    const query = new URLSearchParams(params);
    if (n > 1) query.set("page", String(n));
    const qs = query.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-6 mb-16">
      {page > 1 ? <Link href={hrefFor(page - 1)} rel="prev" className={linkClass}>← Newer</Link> : <span />}
      <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
      {page < totalPages ? <Link href={hrefFor(page + 1)} rel="next" className={linkClass}>Older →</Link> : <span />}
    </nav>
  );
};

export default Pagination;
