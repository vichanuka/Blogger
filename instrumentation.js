// Runs once when the Next.js server starts, before it handles any request.
// Validating required secrets here makes the app refuse to start when they
// are missing, instead of failing later on the first login.
import { getJwtSecret } from "@/lib/auth/session";

export function register() {
  getJwtSecret();
}
