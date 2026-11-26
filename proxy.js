import { NextResponse } from "next/server";
import { verifyToken, COOKIE_NAME } from "@/lib/auth/session";

// Server-side gate for the admin pages (Next.js 16 "proxy", formerly middleware).
// It redirects visitors without a valid admin cookie to the login page before any
// admin page is sent to the browser. The API routes still check the session on
// every request themselves; this is an extra layer, not a replacement.
export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;
  const isAdmin = session?.role === "admin";

  if (pathname === "/admin/login") {
    // Already logged in: skip the login form.
    return isAdmin ? NextResponse.redirect(new URL("/admin/addProduct", request.url)) : NextResponse.next();
  }

  if (!isAdmin) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
