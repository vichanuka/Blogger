import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getJwtSecret } from "@/lib/auth/session";

// Signed tokens for the links in newsletter emails ("confirm my subscription", "unsubscribe").
// A token names one subscriber and one purpose, and can't be forged or edited without the
// server secret, so nobody can confirm or unsubscribe an address that isn't theirs.
//
//   token = base64url(JSON payload) + "." + base64url(HMAC-SHA256(payload))

export const TOKEN_PURPOSES = { confirm: "confirm", unsubscribe: "unsubscribe" };

// Confirmation links expire; unsubscribe links must keep working in old emails, so they don't.
const MAX_AGE_MS = { confirm: 7 * 24 * 60 * 60 * 1000, unsubscribe: null };

/**
 * Signing key. NEWSLETTER_SECRET if set, otherwise derived from JWT_SECRET. Either way it is
 * hashed with a label first, so a newsletter token can never be used as a login token.
 */
function signingKey() {
  const secret = process.env.NEWSLETTER_SECRET || getJwtSecret();
  return createHash("sha256").update(`newsletter-links:${secret}`).digest();
}

const sign = (data) => createHmac("sha256", signingKey()).update(data).digest("base64url");

/** Creates a token for subscriber `id` and `purpose` ("confirm" or "unsubscribe"). */
export function createToken(purpose, id) {
  if (!Object.hasOwn(MAX_AGE_MS, purpose)) throw new Error(`Unknown token purpose: ${purpose}`);
  const payload = Buffer.from(JSON.stringify({ p: purpose, id: String(id), iat: Date.now() })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * Checks a token. Returns { id } when it is genuine, for `purpose`, and not expired;
 * otherwise { error: "invalid" | "expired" }.
 */
export function verifyToken(purpose, token) {
  const [payload, signature, extra] = `${token ?? ""}`.split(".");
  if (!payload || !signature || extra !== undefined) return { error: "invalid" };

  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { error: "invalid" };

  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { error: "invalid" };
  }
  if (data?.p !== purpose || typeof data.id !== "string") return { error: "invalid" };

  const maxAge = MAX_AGE_MS[purpose];
  if (maxAge && !(Date.now() - Number(data.iat) <= maxAge)) return { error: "expired" };

  return { id: data.id };
}
