import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase";


/** GET /api/threads: the guest's conversations, newest first. */
export async function GET() {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const threads = await db().listThreads(guestId);
    return Response.json({
      threads: threads.map(({ id, title, updated_at }) => ({ id, title, updated_at })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
