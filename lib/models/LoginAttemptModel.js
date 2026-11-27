import mongoose from "mongoose";

// One document per rate-limit key (e.g. "login:<ip>", "subscribe:<ip>"), counting attempts
// in the current window. (Named for its first use; lib/auth/rateLimit.js uses it for all limits.)
// MongoDB deletes each document automatically once resetAt has passed (TTL index).
const Schema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
  },
  count: {
    type: Number,
    default: 0,
  },
  resetAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 },
  },
});

const LoginAttemptModel = mongoose.models.loginAttempt || mongoose.model("loginAttempt", Schema);

export default LoginAttemptModel;
