import { authClient } from "@/lib/auth";
import { authError, claimGuest, readCredentials } from "@/lib/auth-claim";
import { HttpError, jsonError } from "@/lib/guest";

/**
 * POST /api/auth/sign-up  { email, password }
 * If the Supabase project requires email confirmation, no session is returned
 * and the user must click the link (handled by /auth/confirm).
 */
export async function POST(req: Request) {
  try {
    const sb = await authClient();
    if (!sb) throw new HttpError(503, "Login isn't configured on this deployment.");
    const creds = readCredentials(await req.json().catch(() => null));
    if (typeof creds === "string") throw new HttpError(400, creds);

    const origin = new URL(req.url).origin;
    const { data, error } = await sb.auth.signUp({
      ...creds,
      options: { emailRedirectTo: `${origin}/auth/confirm` },
    });
    if (error) {
      const e = authError(error, error.message || "Couldn't create the account.");
      throw new HttpError(e.status, e.message);
    }
    // With email confirmation on, Supabase hides existing accounts by
    // returning a user with no identities instead of an error.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new HttpError(409, "An account with that email already exists. Log in instead.");
    }
    if (data.session && data.user) {
      await claimGuest(data.user.id);
      return Response.json({ user: { email: data.user.email ?? null } });
    }
    return Response.json({ needsConfirmation: true });
  } catch (err) {
    return jsonError(err);
  }
}
