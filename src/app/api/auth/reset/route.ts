import { authClient } from "@/lib/auth";
import { authError, readEmail } from "@/lib/auth-claim";
import { HttpError, jsonError } from "@/lib/guest";

/**
 * POST /api/auth/reset  { email }
 * Sends a password-reset link. Always answers the same way for known and
 * unknown emails so the form can't be used to discover accounts.
 */
export async function POST(req: Request) {
  try {
    const sb = await authClient();
    if (!sb) throw new HttpError(503, "Login isn't configured on this deployment.");
    const email = readEmail(await req.json().catch(() => null));
    if (!email) throw new HttpError(400, "Enter a valid email address.");

    const origin = new URL(req.url).origin;
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/confirm?next=/login/reset`,
    });
    // Only surface errors that aren't about the account itself.
    if (error && (error.status === 429 || error.status === 0 || error.name === "AuthRetryableFetchError")) {
      const e = authError(error, "Couldn't send the email.");
      throw new HttpError(e.status, e.message);
    }
    return Response.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
