import { agent, toSnapshot } from "@/lib/fal";
import { HttpError, jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { statusFromSnapshot } from "@/lib/types";


/**
 * POST /api/agent/cancel  Body: { messageId }
 * Requests server + provider cancellation of the message's active response.
 * The open stream observes the final "cancelled" state.
 */
export async function POST(req: Request) {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const { messageId } = ((await req.json().catch(() => ({}))) ?? {}) as {
      messageId?: string;
    };
    const repo = db();
    const message = messageId ? await repo.getMessage(guestId, messageId) : null;
    if (!message) throw new HttpError(404, "Message not found.");

    if (!message.response_id) {
      // Not accepted by fal yet: nothing remote to cancel.
      await repo.updateMessage(message.id, { status: "cancelled" });
      return Response.json({ snapshot: null, status: "cancelled" });
    }

    const view = await agent().responses.cancel(message.response_id, {
      idempotencyKey: `cancel:${message.id}`,
    });
    const snapshot = toSnapshot(view);
    const status = statusFromSnapshot(snapshot);
    await repo.updateMessage(message.id, { snapshot, status });
    return Response.json({ snapshot, status });
  } catch (err) {
    return jsonError(err);
  }
}
