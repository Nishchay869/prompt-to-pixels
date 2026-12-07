import { connection } from "next/server";
import { authEnabled, authProviders, currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/guest";

/**
 * GET /api/auth/session: whether login is available, which providers are on,
 * and who is signed in.
 */
export async function GET() {
  try {
    // Request-time only: never prerender (env and cookies decide the answer).
    await connection();
    const enabled = authEnabled();
    const [user, providers] = enabled
      ? await Promise.all([currentUser(), authProviders()])
      : [null, { google: false, facebook: false }];
    return Response.json({ enabled, providers, user: user ? { email: user.email } : null });
  } catch (err) {
    return jsonError(err);
  }
}
