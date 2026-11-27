import Link from "next/link";

/** Tags as links to their /tag/<tag> pages. Renders nothing when there are no tags. */
const TagList = ({ tags = [], className = "" }) => {
  if (tags.length === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`} aria-label="Tags">
      {tags.map((tag) => (
        <li key={tag}>
          <Link
            href={`/tag/${tag}`}
            className="inline-block border border-black px-2 py-0.5 text-sm bg-white hover:bg-black hover:text-white"
          >
            #{tag}
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default TagList;
