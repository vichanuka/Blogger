import mongoose from "mongoose";
import { ConnectDB } from "@/lib/config/db";
import BlogModel from "@/lib/models/BlogModels";
import EmailModel from "@/lib/models/EmailModel";
import { sendEmail, sendEmails } from "@/lib/email/mailer";
import { confirmationEmail, newPostEmail } from "@/lib/email/templates";
import { TOKEN_PURPOSES, createToken, verifyToken } from "@/lib/email/tokens";
import { toPlainExcerpt } from "@/lib/sanitize";
import { assertSiteUrlConfigured, getSiteUrl } from "@/lib/site";

// Newsletter: double opt-in subscriptions, confirm / unsubscribe links, and emailing a post.

// Don't send another confirmation email to the same pending address more often than this.
const RESEND_CONFIRMATION_AFTER_MS = 10 * 60 * 1000;

export const SUBSCRIBE_MESSAGE = "Almost done! Check your inbox and click the link to confirm your subscription.";

export function confirmUrlFor(subscriberId) {
  return `${getSiteUrl()}/api/email/confirm?token=${createToken(TOKEN_PURPOSES.confirm, subscriberId)}`;
}

/** Page with an "Unsubscribe" button (a page, not a direct action, so link scanners can't unsubscribe people). */
export function unsubscribePageUrlFor(subscriberId) {
  return `${getSiteUrl()}/newsletter/unsubscribe?token=${createToken(TOKEN_PURPOSES.unsubscribe, subscriberId)}`;
}

/** Endpoint for email apps' built-in one-click unsubscribe (RFC 8058, List-Unsubscribe-Post). */
function oneClickUnsubscribeUrlFor(subscriberId) {
  return `${getSiteUrl()}/api/email/unsubscribe?token=${createToken(TOKEN_PURPOSES.unsubscribe, subscriberId)}`;
}

/**
 * Starts a subscription for `email` (already validated and normalized).
 * New, unconfirmed or previously unsubscribed addresses get a confirmation email; nothing is sent
 * to addresses that are already confirmed. The reply is the same in every case, so the form can't
 * be used to find out who is subscribed. Throws if the confirmation email can't be sent.
 */
export async function subscribe(email) {
  assertSiteUrlConfigured();
  await ConnectDB();

  let subscriber = await EmailModel.findOne({ email });
  if (subscriber?.status === "confirmed") return { message: SUBSCRIBE_MESSAGE };

  const recentlySent =
    subscriber?.status === "pending" &&
    subscriber.confirmationSentAt &&
    Date.now() - subscriber.confirmationSentAt.getTime() < RESEND_CONFIRMATION_AFTER_MS;
  if (recentlySent) return { message: SUBSCRIBE_MESSAGE };

  if (!subscriber) {
    try {
      subscriber = await EmailModel.create({ email, status: "pending" });
    } catch (error) {
      // Same address submitted twice at once: the unique index let only one through.
      if (error.code === 11000) return { message: SUBSCRIBE_MESSAGE };
      throw error;
    }
  } else if (subscriber.status === "unsubscribed") {
    subscriber.status = "pending";
    subscriber.unsubscribedAt = null;
  }

  await sendEmail({ to: email, ...confirmationEmail({ confirmUrl: confirmUrlFor(subscriber._id) }) });
  subscriber.confirmationSentAt = new Date();
  await subscriber.save();
  return { message: SUBSCRIBE_MESSAGE };
}

/**
 * Handles a click on a confirmation link.
 * Returns "confirmed" (also when it was already confirmed), "expired" or "invalid".
 */
export async function confirmSubscription(token) {
  const { id, error } = verifyToken(TOKEN_PURPOSES.confirm, token);
  if (error) return error;
  if (!mongoose.isValidObjectId(id)) return "invalid";

  await ConnectDB();
  const subscriber = await EmailModel.findById(id, { status: 1 }).lean();
  if (!subscriber) return "invalid";
  if (subscriber.status === "confirmed") return "confirmed";
  // An old confirmation link must not re-subscribe someone who has since unsubscribed.
  if (subscriber.status !== "pending") return "invalid";

  await EmailModel.updateOne({ _id: id, status: "pending" }, { $set: { status: "confirmed", confirmedAt: new Date() } });
  return "confirmed";
}

/** Handles an unsubscribe. Returns "unsubscribed" (also when already unsubscribed or deleted) or "invalid". */
export async function unsubscribe(token) {
  const { id, error } = verifyToken(TOKEN_PURPOSES.unsubscribe, token);
  if (error || !mongoose.isValidObjectId(id)) return "invalid";

  await ConnectDB();
  await EmailModel.updateOne(
    { _id: id, status: { $ne: "unsubscribed" } },
    { $set: { status: "unsubscribed", unsubscribedAt: new Date() } }
  );
  return "unsubscribed";
}

/**
 * Emails a published post to every confirmed subscriber, once. The post is marked as sent
 * before sending starts, so two clicks (or two admins) can't send it twice.
 * Returns { sent, failed, subscribers } or { error, status } for the API to report.
 */
export async function sendPostToSubscribers(blogId) {
  if (!mongoose.isValidObjectId(blogId)) return { error: "A valid blog ID is required", status: 400 };
  assertSiteUrlConfigured();
  await ConnectDB();

  // Claim the send atomically: only one request can flip newsletterSentAt from null.
  const claimedAt = new Date();
  const blog = await BlogModel.findOneAndUpdate(
    { _id: blogId, status: "published", newsletterSentAt: null },
    { $set: { newsletterSentAt: claimedAt } },
    { returnDocument: "after", projection: { title: 1, slug: 1, description: 1, category: 1, image: 1 } }
  ).lean();

  if (!blog) {
    const existing = await BlogModel.findById(blogId, { status: 1, newsletterSentAt: 1 }).lean();
    if (!existing) return { error: "Blog not found", status: 404 };
    if (existing.status !== "published") return { error: "Publish the post before emailing it", status: 409 };
    return { error: "This post was already emailed to subscribers", status: 409 };
  }

  const release = () => BlogModel.updateOne({ _id: blogId }, { $set: { newsletterSentAt: null } });

  try {
    const subscribers = await EmailModel.find({ status: "confirmed" }, { email: 1 }).lean();
    if (subscribers.length === 0) {
      await release(); // nothing was sent, so the post can still be emailed later
      return { error: "There are no confirmed subscribers yet", status: 409 };
    }

    const base = getSiteUrl();
    const postUrl = `${base}/blogs/${blog.slug}`;
    const imageUrl = blog.image ? (/^https?:\/\//i.test(blog.image) ? blog.image : `${base}${blog.image}`) : null;
    const post = { ...blog, excerpt: toPlainExcerpt(blog.description, 220) };

    const messages = subscribers.map((s) => {
      const oneClickUrl = oneClickUnsubscribeUrlFor(s._id);
      return {
        to: s.email,
        ...newPostEmail({ blog: post, postUrl, imageUrl, unsubscribeUrl: unsubscribePageUrlFor(s._id) }),
        // Lets Gmail, Apple Mail and others show their own "Unsubscribe" button.
        headers: {
          "List-Unsubscribe": `<${oneClickUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      };
    });

    const { sent, failed } = await sendEmails(messages, { idempotencyKey: `post-${blogId}-${claimedAt.getTime()}` });
    if (sent === 0) {
      await release(); // everything failed: allow a retry
      return { error: "Sending failed. Check the email settings and try again.", status: 502 };
    }

    await BlogModel.updateOne({ _id: blogId }, { $set: { newsletterStats: { sent, failed } } });
    return { sent, failed, subscribers: subscribers.length };
  } catch (error) {
    await release();
    throw error;
  }
}
