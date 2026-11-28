import Link from "next/link";
import { categoryColor, categorySlug } from "@/lib/categories";

/** A category label in its own colour, linking to the category page. */
const CategoryChip = ({ category, className = "" }) => (
  <Link
    href={`/category/${categorySlug(category)}`}
    className={`inline-block border border-ink rounded-full px-3 py-0.5 text-xs font-semibold uppercase tracking-wide text-ink hover:bg-accent ${categoryColor(category)} ${className}`}
  >
    {category}
  </Link>
);

export default CategoryChip;
