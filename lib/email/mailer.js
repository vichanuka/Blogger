// Sends email through Brevo's transactional email API
// (https://developers.brevo.com/reference/sendtransacemail).
//
// Environment:
//   BREVO_API_KEY  API key from Brevo: SMTP & API > API Keys (starts with "xkeysib-")
//   EMAIL_FROM     sender, e.g. "Blogger <you@gmail.com>". The address must be a verified sender
//                  in Brevo (Senders, Domains & Dedicated IPs > Senders); no domain is needed.
//
// Without BREVO_API_KEY in development, emails are printed to the server console instead of
// sent, so the whole flow (including the links) can be tried locally. In production a missing
// key is an error.
//
// To use another provider, replace sendOne() below; nothing else depends on Brevo.

import { ConfigError } from "@/lib/site";

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const CONCURRENCY = 5; // requests in flight at once, to stay well under Brevo's rate limit

/** "brevo" when a key is set, "console" in development without one, otherwise null. */
export function getEmailMode() {
  if (process.env.BREVO_API_KEY) return "brevo";
  return process.env.NODE_ENV === "production" ? null : "console";
}

/** Parses EMAIL_FROM ("Name <email>" or just "email") into Brevo's { name, email }. */
function getSender() {
  const from = (process.env.EMAIL_FROM || "").trim();
  if (!from) throw new ConfigError("Email is not configured: set EMAIL_FROM to a verified Brevo sender.");
  const match = from.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim() || "Blogger", email: match[2].trim() };
  return { name: "Blogger", email: from };
}

async function sendOne(message, sender) {
  const response = await fetch(BREVO_SEND_URL, {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender,
      to: [{ email: message.to }],
      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text,
      ...(message.headers && { headers: message.headers }),
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Brevo responded ${response.status}: ${detail.slice(0, 300)}`);
  }
}

function logToConsole(messages) {
  for (const m of messages) {
    console.log(
      `\n[email:console] To: ${m.to}\nSubject: ${m.subject}\n${m.text}\n[email:console] (not sent: BREVO_API_KEY is not set)\n`
    );
  }
}

/**
 * Sends one or more emails: [{ to, subject, html, text, headers? }].
 * Each email is its own request; a failed one doesn't stop the others.
 * The second argument ({ idempotencyKey }) is accepted for compatibility; Brevo has no equivalent,
 * so double sends are prevented by the caller (see sendPostToSubscribers).
 * Returns { sent, failed }.
 */
export async function sendEmails(messages) {
  const mode = getEmailMode();
  if (!mode) throw new ConfigError("Email is not configured: set BREVO_API_KEY and EMAIL_FROM.");
  if (mode === "console") {
    logToConsole(messages);
    return { sent: messages.length, failed: 0 };
  }

  const sender = getSender();
  let sent = 0;
  let failed = 0;
  let next = 0;

  async function worker() {
    while (next < messages.length) {
      const message = messages[next++];
      try {
        await sendOne(message, sender);
        sent++;
      } catch (error) {
        console.error(`Email to ${message.to} failed:`, error.message);
        failed++;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, messages.length) }, worker));
  return { sent, failed };
}

/** Sends a single email; throws if it fails. */
export async function sendEmail(message) {
  const { failed } = await sendEmails([message]);
  if (failed > 0) throw new Error("Email could not be sent");
}
