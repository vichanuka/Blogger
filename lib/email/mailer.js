// Sends email through Resend's HTTP API (https://resend.com/docs/api-reference).
//
// Environment:
//   RESEND_API_KEY  API key from the Resend dashboard
//   EMAIL_FROM      sender, e.g. "Blogger <newsletter@yourdomain.com>" (the domain must be
//                   verified in Resend; "onboarding@resend.dev" works for testing, but only
//                   delivers to your own Resend account's address)
//
// Without RESEND_API_KEY in development, emails are printed to the server console instead of
// sent, so the whole flow (including the links) can be tried locally. In production a missing
// key is an error.
//
// To use another provider, replace sendBatch() below; nothing else depends on Resend.

import { ConfigError } from "@/lib/site";

const RESEND_BATCH_URL = "https://api.resend.com/emails/batch";
const BATCH_SIZE = 100; // Resend's maximum per batch call
const PAUSE_BETWEEN_BATCHES_MS = 600; // stay under Resend's default rate limit

/** "resend" when a key is set, "console" in development without one, otherwise null. */
export function getEmailMode() {
  if (process.env.RESEND_API_KEY) return "resend";
  return process.env.NODE_ENV === "production" ? null : "console";
}

function getFrom() {
  return process.env.EMAIL_FROM || "Blogger <onboarding@resend.dev>";
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendBatch(messages, idempotencyKey) {
  const response = await fetch(RESEND_BATCH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      // If a retry repeats this exact batch within 24h, Resend won't send it twice.
      ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
    },
    body: JSON.stringify(
      messages.map((m) => ({
        from: getFrom(),
        to: [m.to],
        subject: m.subject,
        html: m.html,
        text: m.text,
        ...(m.headers && { headers: m.headers }),
      }))
    ),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend responded ${response.status}: ${detail.slice(0, 300)}`);
  }
}

function logToConsole(messages) {
  for (const m of messages) {
    console.log(
      `\n[email:console] To: ${m.to}\nSubject: ${m.subject}\n${m.text}\n[email:console] (not sent: RESEND_API_KEY is not set)\n`
    );
  }
}

/**
 * Sends one or more emails: [{ to, subject, html, text, headers? }].
 * Messages go out in batches; a failed batch doesn't stop the others.
 *   idempotencyKey  optional prefix; each batch gets "<prefix>-<batch number>"
 * Returns { sent, failed }.
 */
export async function sendEmails(messages, { idempotencyKey } = {}) {
  const mode = getEmailMode();
  if (!mode) throw new ConfigError("Email is not configured: set RESEND_API_KEY and EMAIL_FROM.");
  if (mode === "console") {
    logToConsole(messages);
    return { sent: messages.length, failed: 0 };
  }

  let sent = 0;
  let failed = 0;
  for (let i = 0; i < messages.length; i += BATCH_SIZE) {
    const batch = messages.slice(i, i + BATCH_SIZE);
    if (i > 0) await sleep(PAUSE_BETWEEN_BATCHES_MS);
    try {
      await sendBatch(batch, idempotencyKey && `${idempotencyKey}-${i / BATCH_SIZE}`);
      sent += batch.length;
    } catch (error) {
      console.error(`Email batch ${i / BATCH_SIZE} failed:`, error.message);
      failed += batch.length;
    }
  }
  return { sent, failed };
}

/** Sends a single email; throws if it fails. */
export async function sendEmail(message) {
  const { failed } = await sendEmails([message]);
  if (failed > 0) throw new Error("Email could not be sent");
}
