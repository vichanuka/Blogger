// Display formatting shared by server and client components.

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  // Fixed time zone, so the server and the browser always print the same date.
  timeZone: "UTC",
});

/** "2026-11-27T14:00:00.000Z" -> "Nov 27, 2026". Returns "" for a missing or invalid date. */
export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}

const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  // (dateStyle/timeStyle can't be combined with timeZoneName, so the parts are listed.)
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

/** "2026-11-27T14:30:00.000Z" -> "Nov 27, 2026, 2:30 PM UTC". Returns "" for a missing or invalid date. */
export function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateTimeFormat.format(date);
}

/** 1 -> "1 min read" */
export function formatReadingTime(minutes) {
  return `${minutes ?? 1} min read`;
}
