import { agent } from "@/lib/fal";
import { pipeAgentToSSE } from "@/lib/agent-stream";
import { HttpError, jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const maxDuration = 300;

/**
 * GET /api/agent/resume?messageId=…
 * Re-attach to an in-flight (or just-answered) agent response by the
 * responseId stored on the assistant message, and stream it as SSE.
 */
export async function GET(req: Request) {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const messageId = new URL(req.url).searchParams.get("messageId") ?? "";
    const repo = db();
    const message = await repo.getMessage(guestId, messageId);
    if (!message || message.role !== "assistant") {
      throw new HttpError(404, "Message not found.");
    }
    if (!message.response_id) {
      throw new HttpError(409, "This run never started. Send the prompt again.");
    }

    const prompt = await promptFor(message.thread_id, message.id);
    const responseId = message.response_id;

    return pipeAgentToSSE({
      guestId,
      threadId: message.thread_id,
      assistantMessageId: message.id,
      prompt,
      preamble: [{ type: "accepted", responseId }],
      open: () => agent().responses.stream(responseId),
    });
  } catch (err) {
    return jsonError(err);
  }
}

/** The user prompt that preceded this assistant message. */
async function promptFor(threadId: string, assistantId: string) {
  const msgs = await db().listMessages(threadId);
  const idx = msgs.findIndex((m) => m.id === assistantId);
  for (let i = idx - 1; i >= 0; i--) {
    if (msgs[i].role === "user") return msgs[i].text;
  }
  return "";
}
