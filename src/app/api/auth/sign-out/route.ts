import { authClient } from "@/lib/auth";
import { jsonError } from "@/lib/guest";

/** POST /api/auth/sign-out */
export async function POST() {
  try {
    const sb = await authClient();
    if (sb) await sb.auth.signOut();
    return Response.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
