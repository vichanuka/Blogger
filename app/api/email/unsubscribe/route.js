import { NextResponse } from "next/server";
import { unsubscribe } from "@/lib/newsletter";

// POST /api/email/unsubscribe?token=...
// Two callers:
//   - the "Unsubscribe" button on /newsletter/unsubscribe (a normal form post): redirected to a result page
//   - email apps' one-click unsubscribe (RFC 8058): they POST "List-Unsubscribe=One-Click" and only
//     need a 2xx status back
// Only POST unsubscribes. A GET does nothing, because link scanners open links in emails.
export async function POST(request) {
  let isOneClick = false;
  try {
    const body = await request.text();
    isOneClick = new URLSearchParams(body).get("List-Unsubscribe") === "One-Click";
  } catch {
    // No readable body: treat it as the form.
  }

  let result;
  try {
    result = await unsubscribe(request.nextUrl.searchParams.get("token"));
  } catch (error) {
    console.error("POST /api/email/unsubscribe error:", error);
    result = "error";
  }

  if (isOneClick) {
    const status = result === "unsubscribed" ? 200 : result === "invalid" ? 400 : 500;
    return new NextResponse(null, { status });
  }
  return NextResponse.redirect(new URL(`/newsletter?status=${result}`, request.url), 303);
}

// Someone opened the one-click URL in a browser: show them the page with the button instead.
export function GET(request) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  return NextResponse.redirect(
    new URL(`/newsletter/unsubscribe?token=${encodeURIComponent(token)}`, request.url),
    303
  );
}
