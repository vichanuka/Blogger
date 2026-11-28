import LoginAttemptModel from "@/lib/models/LoginAttemptModel";

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Best-effort client IP. On Vercel and most reverse proxies the first entry of
 * x-forwarded-for is the real client. If the app is exposed directly without a
 * proxy, clients can spoof this header, so put a proxy in front in production.
 */
export function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Counts one attempt for `key` (e.g. "login:1.2.3.4") and reports whether it is allowed:
 * at most `max` attempts per `windowMs`. The counter is incremented atomically *before*
 * the guarded work runs, so parallel requests cannot slip past the limit.
 *
 * Returns { allowed: true } or { allowed: false, retryAfterSeconds }.
 */
export async function registerAttempt(key, { max, windowMs }) {
  const now = new Date();

  // The TTL monitor only runs about once a minute, so clear an expired window ourselves.
  await LoginAttemptModel.deleteOne({ key, resetAt: { $lte: now } });

  const attempt = await LoginAttemptModel.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { resetAt: new Date(now.getTime() + windowMs) } },
    { upsert: true, returnDocument: "after" }
  );

  if (attempt.count > max) {
    const retryAfterSeconds = Math.max(1, Math.ceil((attempt.resetAt.getTime() - now.getTime()) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true };
}

/** Login: 5 attempts per 15 minutes per IP. The password is checked only if this allows it. */
export function registerLoginAttempt(key) {
  return registerAttempt(key, { max: MAX_LOGIN_ATTEMPTS, windowMs: LOGIN_WINDOW_MS });
}

/** Clears the counter after a successful login. */
export async function clearLoginAttempts(key) {
  await LoginAttemptModel.deleteOne({ key });
}
