import mongoose from "mongoose";

export const SUBSCRIBER_STATUSES = ["pending", "confirmed", "unsubscribed"];

const Schema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true, // the database itself rejects duplicate subscriptions
    lowercase: true,
    trim: true,
  },
  // Double opt-in: "pending" until the confirmation link is clicked. Only "confirmed"
  // subscribers receive the newsletter. Unsubscribing keeps the record (so the address isn't
  // emailed again by mistake) but marks it "unsubscribed".
  status: {
    type: String,
    enum: SUBSCRIBER_STATUSES,
    default: "pending",
    index: true,
  },
  // When the address first signed up.
  date: {
    type: Date,
    default: Date.now,
  },
  confirmedAt: { type: Date, default: null },
  unsubscribedAt: { type: Date, default: null },
  // When the last confirmation email went out (used to avoid re-sending it on every click).
  confirmationSentAt: { type: Date, default: null },
});

const EmailModel = mongoose.models.email || mongoose.model("email", Schema);

export default EmailModel;
