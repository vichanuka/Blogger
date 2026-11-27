import sanitizeHtml from "sanitize-html";

// Tags and attributes a blog post may contain. Anything else (script, iframe,
// inline event handlers like onerror=, javascript: links, style=) is stripped.
const BLOG_HTML_OPTIONS = {
  allowedTags: [
    "h1", "h2", "h3", "h4", "h5", "h6",
    "p", "br", "hr", "blockquote", "pre", "code",
    "strong", "b", "em", "i", "u", "s", "mark", "sub", "sup",
    "ul", "ol", "li",
    "a", "img",
    "table", "thead", "tbody", "tr", "th", "td",
    "figure", "figcaption", "span", "div",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "title", "width", "height"],
    ol: ["start"], // numbered lists that don't start at 1 (rich-text editor)
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  // Links that open a new tab must not give the new page access to window.opener.
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target === "_blank" ? { ...attribs, rel: "noopener noreferrer" } : attribs,
    }),
  },
};

/** Removes anything dangerous from blog HTML, keeping normal formatting. */
export function sanitizeBlogHtml(html) {
  return sanitizeHtml(`${html ?? ""}`, BLOG_HTML_OPTIONS);
}

/** All the text of a blog post, without HTML. Stored for full-text search. */
export function htmlToPlainText(html) {
  return toPlainExcerpt(html, Infinity);
}

const WORDS_PER_MINUTE = 200;

/** Estimated reading time in whole minutes (at least 1). */
export function readingMinutes(html) {
  const words = htmlToPlainText(html).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Converts blog HTML to a short plain-text excerpt for cards and previews. */
export function toPlainExcerpt(html, maxLength = 120) {
  // Put a space before every tag so "<h2>Hi</h2><p>there" becomes "Hi there", not "Hithere".
  const spaced = `${html ?? ""}`.replace(/</g, " <");
  const text = sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength).trimEnd()}…` : text;
}
