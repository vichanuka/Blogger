import { ConnectDB } from "@/lib/config/db";
import AdminModel from "@/lib/models/AdminModel";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { signToken, COOKIE_NAME, COOKIE_OPTIONS } from "@/lib/auth/session";
import { getClientIp, registerLoginAttempt, clearLoginAttempts } from "@/lib/auth/rateLimit";
import { normalizeEmail } from "@/lib/validation";
import { NextResponse } from "next/server";

const DUMMY_HASH = hashPassword("dummy-password-for-timing-equalization");

function invalidCredentials() {
  return NextResponse.json(
    { success: false, message: "Invalid email or password" },
    { status: 401 }
  );
}

export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: "Invalid request body" }, { status: 400 });
    }

    const { email, password } = body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return NextResponse.json(
        { success: false, message: "Email and password are required" },
        { status: 400 }
      );
    }

    await ConnectDB();

    const rateLimitKey = `login:${getClientIp(request)}`;
    const limit = await registerLoginAttempt(rateLimitKey);
    if (!limit.allowed) {
      const minutes = Math.ceil(limit.retryAfterSeconds / 60);
      return NextResponse.json(
        { success: false, message: `Too many login attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    // Login never creates accounts. Admins are created offline with:
    //   npm run create-admin -- <email>
    const admin = await AdminModel.findOne({ email: normalizeEmail(email) });
    // Always run the (slow) hash check, even for unknown emails, so response
    // time does not reveal which emails have admin accounts.
    const passwordOk = verifyPassword(password, admin?.password ?? DUMMY_HASH);
    if (!admin || !passwordOk) {
      return invalidCredentials();
    }

    await clearLoginAttempts(rateLimitKey);

    const token = await signToken({
      id: admin._id.toString(),
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    const response = NextResponse.json({
      success: true,
      message: "Login successful",
      admin: { email: admin.email, name: admin.name },
    });

    response.cookies.set(COOKIE_NAME, token, COOKIE_OPTIONS);
    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { success: false, message: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
