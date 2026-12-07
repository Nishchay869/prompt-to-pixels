import { HttpError, jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { removeStoredFiles } from "@/lib/storage";


type Ctx = { params: Promise<{ threadId: string }> };

/** GET /api/threads/:id: thread with its messages. */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const { threadId } = await params;
    const repo = db();
    const thread = await repo.getThread(guestId, threadId);
    if (!thread) throw new HttpError(404, "Chat not found.");
    const messages = await repo.listMessages(thread.id);
    return Response.json({
      thread: { id: thread.id, title: thread.title },
      messages,
    });
  } catch (err) {
    return jsonError(err);
  }
}

/** DELETE /api/threads/:id */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const { threadId } = await params;
    const repo = db();
    // Remove this chat's permanent media copies along with the chat.
    const files = (await repo.listCreations(guestId, 1000))
      .filter((c) => c.thread_id === threadId)
      .map((c) => c.url);
    await repo.deleteThread(guestId, threadId);
    await removeStoredFiles(files);
    return Response.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
