// Creates an admin account. Run from the project root:
//
//   npm run create-admin -- you@example.com
//
// The password is read from the ADMIN_PASSWORD environment variable if set
// (useful on a server / CI), otherwise you are prompted for it with hidden input.
// Passing the password as a command-line argument is intentionally NOT
// supported, because it would end up in your shell history.

import readline from "node:readline";
import mongoose from "mongoose";
import AdminModel from "../lib/models/AdminModel.js";
import { hashPassword } from "../lib/auth/password.js";

const MIN_PASSWORD_LENGTH = 10;

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

// Prompt without echoing the typed characters to the terminal.
function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (str) => {
      // Let the question itself and the final newline through, hide everything else.
      if (str.startsWith(question) || str === "\r\n" || str === "\n") rl.output.write(str);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function getPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (!process.stdin.isTTY) fail("No terminal for a password prompt. Set ADMIN_PASSWORD instead.");

  const password = await promptHidden("Password: ");
  const confirm = await promptHidden("Confirm password: ");
  if (password !== confirm) fail("Passwords do not match.");
  return password;
}

async function main() {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || "").toLowerCase().trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail("Usage: npm run create-admin -- <email>   (or set ADMIN_EMAIL)");
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) fail("MONGODB_URI is not set. Make sure it is in .env.local.");

  const password = await getPassword();
  if (password.length < MIN_PASSWORD_LENGTH) {
    fail(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  await mongoose.connect(uri);
  try {
    // Make sure the unique index on email exists, so the database itself
    // rejects duplicates even if this script runs twice at the same time.
    await AdminModel.init();

    if (await AdminModel.exists({ email })) {
      fail(`An admin with email ${email} already exists. Nothing was changed.`);
    }

    await AdminModel.create({ email, password: hashPassword(password), name: "Admin", role: "admin" });
    console.log(`\n✔ Admin ${email} created. You can now log in at /admin/login.`);
  } catch (error) {
    if (error.code === 11000) fail(`An admin with email ${email} already exists.`);
    throw error;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => fail(error.message));
