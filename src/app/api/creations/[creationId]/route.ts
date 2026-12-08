import { HttpError, jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { removeStoredFiles } from "@/lib/storage";

type Ctx = { params: Promise<{ creationId: string }> };

/**
 * DELETE /api/creations/:id: remove a creation from "My creations".
 * Studio results also lose their stored file. Chat results keep it, because
 * the chat that made them still shows it.
 */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const owner = await requireOwner(); // owner: user id or guest id
    const { creationId } = await params;
    const removed = await db().deleteCreation(owner, creationId);
    if (!removed) throw new HttpError(404, "That creation is already gone.");
    if (removed.fal_artifact_id.startsWith("studio-")) await removeStoredFiles([removed.url]);
    return Response.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
