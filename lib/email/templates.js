import { SITE_NAME } from "@/lib/site";

// Email bodies: each template returns { subject, html, text }. Plain inline-styled HTML,
// because many email apps ignore <style> blocks and external CSS.

function escapeHtml(value) {
  return `${value ?? ""}`
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const button = (href, label) =>
  `<a href="${escapeHtml(href)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;padding:12px 24px;font-weight:600;">${escapeHtml(label)}</a>`;

function layout(innerHtml, footerHtml = "") {
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f3f4f6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #000;font-family:Arial,Helvetica,sans-serif;color:#111;">
        <tr><td style="padding:20px 28px;border-bottom:1px solid #000;font-size:20px;font-weight:700;">${escapeHtml(SITE_NAME)}</td></tr>
        <tr><td style="padding:28px;font-size:16px;line-height:1.5;">${innerHtml}</td></tr>
      </table>
      ${footerHtml ? `<p style="max-width:560px;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6b7280;line-height:1.5;">${footerHtml}</p>` : ""}
    </td></tr>
  </table>
</body>
</html>`;
}

/** Sent right after someone subscribes: they must click to confirm (double opt-in). */
export function confirmationEmail({ confirmUrl }) {
  const subject = `Confirm your subscription to ${SITE_NAME}`;
  const html = layout(
    `<p style="margin:0 0 16px;">Thanks for subscribing! Please confirm your email address to start receiving new posts.</p>
     <p style="margin:24px 0;">${button(confirmUrl, "Confirm subscription")}</p>
     <p style="margin:0;font-size:14px;color:#4b5563;">This link expires in 7 days.</p>`,
    "If you didn't subscribe, ignore this email and you won't hear from us again."
  );
  const text = `Thanks for subscribing to ${SITE_NAME}!

Confirm your email address to start receiving new posts:
${confirmUrl}

This link expires in 7 days. If you didn't subscribe, ignore this email and you won't hear from us again.`;
  return { subject, html, text };
}

/** A new post, sent to confirmed subscribers. */
export function newPostEmail({ blog, postUrl, imageUrl, unsubscribeUrl }) {
  const subject = blog.title;
  const html = layout(
    `${imageUrl ? `<a href="${escapeHtml(postUrl)}"><img src="${escapeHtml(imageUrl)}" alt="" width="504" style="display:block;width:100%;height:auto;border:1px solid #000;margin:0 0 20px;"></a>` : ""}
     <p style="margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;">New post · ${escapeHtml(blog.category)}</p>
     <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;">${escapeHtml(blog.title)}</h1>
     <p style="margin:0 0 24px;color:#374151;">${escapeHtml(blog.excerpt)}</p>
     <p style="margin:0;">${button(postUrl, "Read the post")}</p>`,
    `You're receiving this because you subscribed to ${escapeHtml(SITE_NAME)}. <a href="${escapeHtml(unsubscribeUrl)}" style="color:#6b7280;">Unsubscribe</a>`
  );
  const text = `New post on ${SITE_NAME}: ${blog.title}

${blog.excerpt}

Read it here: ${postUrl}

--
You're receiving this because you subscribed to ${SITE_NAME}.
Unsubscribe: ${unsubscribeUrl}`;
  return { subject, html, text };
}
