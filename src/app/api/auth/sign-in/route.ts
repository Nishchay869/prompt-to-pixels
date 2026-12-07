import { authClient } from "@/lib/auth";
import { authError, claimGuest, readCredentials } from "@/lib/auth-claim";
import { HttpError, jsonError } from "@/lib/guest";

/** POST /api/auth/sign-in  { email, password } */
export async function POST(req: Request) {
  try {
    const sb = await authClient();
    if (!sb) throw new HttpError(503, "Login isn't configured on this deployment.");
    const creds = readCredentials(await req.json().catch(() => null));
    if (typeof creds === "string") throw new HttpError(400, creds);

    const { data, error } = await sb.auth.signInWithPassword(creds);
    if (error || !data.user) {
      const e = authError(error, "Wrong email or password.");
      throw new HttpError(e.status, e.message);
    }
    await claimGuest(data.user.id);
    return Response.json({ user: { email: data.user.email ?? null } });
  } catch (err) {
    return jsonError(err);
  }
}
