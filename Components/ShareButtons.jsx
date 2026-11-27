'use client'
import { useEffect, useRef, useState } from "react";
import { FacebookIcon, LinkedInIcon, LinkIcon, XIcon } from "./SocialIcons";

const buttonClass =
  "flex items-center justify-center w-12 h-12 border border-black bg-white hover:bg-black hover:text-white transition-colors shadow-[-4px_4px_0px_#000000]";

/**
 * Share links for one post. url must be absolute (e.g. https://myblog.com/blogs/my-post),
 * because it is opened on another site.
 */
const ShareButtons = ({ url, title }) => {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef(null);
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const targets = [
    { name: "X", href: `https://x.com/intent/post?url=${u}&text=${t}`, Icon: XIcon },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, Icon: FacebookIcon },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, Icon: LinkedInIcon },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. insecure context): let the reader copy it by hand.
      window.prompt("Copy this link:", url);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {targets.map(({ name, href, Icon }) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share on ${name}`}
          title={`Share on ${name}`}
          className={buttonClass}
        >
          <Icon />
        </a>
      ))}
      <button type="button" onClick={copyLink} aria-label="Copy link to this post" title="Copy link" className={buttonClass}>
        <LinkIcon />
      </button>
      {/* Announced to screen readers when the link is copied. */}
      <span role="status" className="text-sm text-gray-700 min-w-[4rem]">
        {copied ? "Link copied!" : ""}
      </span>
    </div>
  );
};

export default ShareButtons;
