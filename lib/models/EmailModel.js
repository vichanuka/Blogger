import mongoose from "mongoose";

const Schema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true, // the database itself rejects duplicate subscriptions
    lowercase: true,
    trim: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
});

const EmailModel = mongoose.models.email || mongoose.model("email", Schema);

export default EmailModel;
