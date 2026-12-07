import { authClient } from "@/lib/auth";
import { authError, checkPassword } from "@/lib/auth-claim";
import { HttpError, jsonError } from "@/lib/guest";

/**
 * POST /api/auth/update-password  { password }
 * Used after a reset link signs the user in (recovery session).
 */
export async function POST(req: Request) {
  try {
    const sb = await authClient();
    if (!sb) throw new HttpError(503, "Login isn't configured on this deployment.");
    const { password } = ((await req.json().catch(() => null)) ?? {}) as { password?: unknown };
    const bad = checkPassword(password);
    if (bad) throw new HttpError(400, bad);

    const { data: who } = await sb.auth.getUser();
    if (!who.user) throw new HttpError(401, "Your reset link expired. Request a new one.");

    const { error } = await sb.auth.updateUser({ password: password as string });
    if (error) {
      const e = authError(error, error.message || "Couldn't update the password.");
      throw new HttpError(e.status, e.message);
    }
    return Response.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
