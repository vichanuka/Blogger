import { NextResponse } from "next/server";
import { confirmSubscription } from "@/lib/newsletter";

// GET /api/email/confirm?token=...  (the link in the confirmation email)
// Confirms the subscription, then sends the reader to a page saying how it went.
export async function GET(request) {
  let result;
  try {
    result = await confirmSubscription(request.nextUrl.searchParams.get("token"));
  } catch (error) {
    console.error("GET /api/email/confirm error:", error);
    result = "error";
  }
  return NextResponse.redirect(new URL(`/newsletter?status=${result}`, request.url), 303);
}
