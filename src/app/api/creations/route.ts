import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase";


/** GET /api/creations: the guest's generated media for the gallery drawer. */
export async function GET() {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const creations = (await db().listCreations(guestId)).map((c) =>
      // Studio results have no chat to open (some sit in the hidden studio chat).
      c.fal_artifact_id.startsWith("studio-") ? { ...c, thread_id: null, message_id: null } : c,
    );
    return Response.json({ creations });
  } catch (err) {
    return jsonError(err);
  }
}
