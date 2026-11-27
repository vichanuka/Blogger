import { NextResponse } from "next/server";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { sendPostToSubscribers } from "@/lib/newsletter";
import { ConfigError } from "@/lib/site";

// POST /api/blog/newsletter?id=<blogId>   (admin only)
// Emails a published post to all confirmed subscribers. Each post can be sent only once.
export async function POST(request) {
  const admin = await verifyAdminSession(request);
  if (!admin) {
    return unauthorizedResponse("Admin authentication required to email subscribers");
  }

  try {
    const result = await sendPostToSubscribers(request.nextUrl.searchParams.get("id"));
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: result.status });
    }

    const { sent, failed } = result;
    const message =
      failed > 0
        ? `Sent to ${sent} subscriber(s); ${failed} could not be sent.`
        : `Sent to ${sent} subscriber(s).`;
    return NextResponse.json({ success: true, message, sent, failed, newsletterSentAt: new Date().toISOString() });
  } catch (error) {
    console.error("POST /api/blog/newsletter error:", error);
    return NextResponse.json(
      // A missing setting is worth telling the admin about; other errors stay in the server log.
      { success: false, message: error instanceof ConfigError ? error.message : "Failed to send the newsletter" },
      { status: 500 }
    );
  }
}
