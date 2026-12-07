import "server-only";

import { cookies } from "next/headers";
import { db } from "./supabase";

const GUEST_COOKIE = "gs_guest";

/**
 * After a successful sign-in, move the guest session's threads, creations
 * and skills to the user so nothing made before logging in is lost.
 */
export async function claimGuest(userId: string) {
  const guestId = (await cookies()).get(GUEST_COOKIE)?.value;
  if (!guestId || guestId === userId) return;
  try {
    await db().claimGuestData(guestId, userId);
  } catch (e) {
    console.error("[auth] claim guest data", e);
  }
}

type AuthErr = { name?: string; status?: number; code?: string; message?: string } | null | undefined;

/** Supabase auth errors caused by the network rather than the credentials. */
export function isUnreachable(error: AuthErr) {
  return Boolean(error && (error.name === "AuthRetryableFetchError" || error.status === 0));
}

/** Map Supabase Auth error codes to a status + message a person can act on. */
export function authError(error: AuthErr, fallback: string): { status: number; message: string } {
  if (isUnreachable(error)) return { status: 503, message: "Couldn't reach the login service. Try again." };
  switch (error?.code) {
    case "invalid_credentials":
      return { status: 401, message: "Wrong email or password." };
    case "email_not_confirmed":
      return { status: 403, message: "Confirm your email first. Check your inbox for the link." };
    case "user_already_exists":
    case "email_exists":
      return { status: 409, message: "An account with that email already exists. Log in instead." };
    case "weak_password":
      return { status: 400, message: error.message || "Choose a stronger password." };
    case "over_email_send_rate_limit":
      return { status: 429, message: "Too many emails sent. Wait a minute, then try again." };
    case "over_request_rate_limit":
      return { status: 429, message: "Too many attempts. Wait a moment, then try again." };
    case "signup_disabled":
      return { status: 403, message: "New sign-ups are turned off." };
    case "email_address_not_authorized":
      return {
        status: 400,
        message:
          "Supabase's built-in email only sends to your project's team members. Use a team member's email, turn off \"Confirm email\", or set up custom SMTP in Supabase.",
      };
    case "email_address_invalid":
      return { status: 400, message: "That email address can't be used." };
    case "same_password":
      return { status: 400, message: "Use a different password from your current one." };
    case "session_not_found":
    case "refresh_token_not_found":
      return { status: 401, message: "Your session expired. Request a new link." };
  }
  if (error?.status === 429) return { status: 429, message: "Too many attempts. Wait a moment, then try again." };
  return { status: 400, message: fallback };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readEmail(body: unknown): string | null {
  const b = (body ?? {}) as { email?: unknown };
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  return EMAIL_RE.test(email) && email.length <= 254 ? email : null;
}

export function checkPassword(password: unknown): string | null {
  if (typeof password !== "string" || password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 72) return "Password must be 72 characters or fewer.";
  return null;
}

export function readCredentials(body: unknown): { email: string; password: string } | string {
  const email = readEmail(body);
  if (!email) return "Enter a valid email address.";
  const password = (body as { password?: unknown })?.password;
  const bad = checkPassword(password);
  if (bad) return bad;
  return { email, password: password as string };
}

/** Only same-site relative paths may be used as a post-login destination. */
export function safeNext(next: string | null | undefined, fallback = "/") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
