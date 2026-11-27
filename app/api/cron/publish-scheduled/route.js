import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { publishDueBlogs } from "@/lib/blogs";

// GET /api/cron/publish-scheduled   Authorization: Bearer <CRON_SECRET>
//
// Optional. Scheduled posts already go live on the first visit after their time (lib/blogs.js).
// For exact timing on a site with few visitors, call this every few minutes from a scheduler:
// Vercel Cron (sends the Authorization header itself when CRON_SECRET is set), GitHub Actions,
// cron-job.org, etc.
// Responds 404 until CRON_SECRET is set, so the endpoint does nothing unless configured.

export const dynamic = "force-dynamic";

function isAuthorized(request, secret) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isAuthorized(request, secret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const published = await publishDueBlogs({ force: true });
    return NextResponse.json({ published });
  } catch (error) {
    console.error("Cron publish-scheduled failed:", error);
    return NextResponse.json({ error: "Failed to publish scheduled posts" }, { status: 500 });
  }
}
