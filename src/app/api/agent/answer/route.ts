import { AgentRequestError } from "@fal-ai/client";
import { agent, toSnapshot } from "@/lib/fal";
import { HttpError, friendlyError, jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { statusFromSnapshot, type AgentAnswer } from "@/lib/types";

/**
 * POST /api/agent/answer
 * Body: { messageId, inputRequestId, answer: AgentAnswer }
 *    or { messageId, inputRequestId, retry: true }
 *
 * Submits the user's reply to a pending clarification/approval. The client
 * then re-attaches with /api/agent/resume to watch the next turn.
 *
 * Per the SDK docs, the exact answer body is saved *before* the first attempt
 * and always sent with the same idempotency key. `retry: true` replays that
 * saved body, which is the documented recovery for `fal.pending_submission`
 * and for a lost acknowledgement.
 */
export async function POST(req: Request) {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const body = (await req.json().catch(() => null)) as {
      messageId?: string;
      inputRequestId?: string;
      answer?: AgentAnswer;
      retry?: boolean;
    } | null;
    if (!body?.messageId || !body.inputRequestId || (!body.answer && !body.retry)) {
      throw new HttpError(400, "messageId, inputRequestId and answer are required.");
    }

    const repo = db();
    const message = await repo.getMessage(guestId, body.messageId);
    if (!message?.response_id) throw new HttpError(404, "Message not found.");
    const responseId = message.response_id;
    const inputRequestId = body.inputRequestId;
    const saved = message.answers?.[inputRequestId];

    let answer: AgentAnswer;
    if (body.retry) {
      if (!saved) throw new HttpError(409, "No saved answer to retry. Answer the question again.");
      answer = saved;
    } else if (saved) {
      // Already submitted once: replay the identical body. A different body
      // under the same idempotency key would be rejected as a conflict.
      answer = saved;
    } else {
      answer = validateAnswer(body.answer!);
      await repo.updateMessage(message.id, {
        answers: { ...(message.answers ?? {}), [inputRequestId]: answer },
      });
    }

    try {
      const view = await agent().responses.answer(
        responseId,
        { input_request_id: inputRequestId, answer },
        { idempotencyKey: `answer:${message.id}:${inputRequestId}`.slice(0, 200) },
      );
      const snapshot = toSnapshot(view);
      await repo.updateMessage(message.id, {
        snapshot,
        status: statusFromSnapshot(snapshot),
      });
      return Response.json({ snapshot });
    } catch (err) {
      // Stale or rejected input (e.g. it expired or was already answered):
      // the docs say to retrieve the response and render its current pending
      // inputs, so send the fresh snapshot along with the error.
      const status = err instanceof AgentRequestError ? err.status : undefined;
      if (status === 400 || status === 404 || status === 409 || status === 422) {
        const fresh = toSnapshot(await agent().responses.retrieve(responseId));
        await repo.updateMessage(message.id, {
          snapshot: fresh,
          status: statusFromSnapshot(fresh),
        });
        return Response.json(
          {
            error: friendlyError(
              (err as Error).message || "That question is no longer open. Here's the latest state.",
              status,
            ),
            snapshot: fresh,
          },
          { status },
        );
      }
      throw err;
    }
  } catch (err) {
    return jsonError(err);
  }
}

function validateAnswer(a: AgentAnswer): AgentAnswer {
  if (a.kind === "approval") {
    if (a.decision !== "approve" && a.decision !== "reject") {
      throw new HttpError(400, "Invalid approval decision.");
    }
    return { kind: "approval", decision: a.decision };
  }
  if (a.kind !== "answers" || !Array.isArray(a.answers) || !a.answers.length) {
    throw new HttpError(400, "Answer every question.");
  }
  return {
    kind: "answers",
    answers: a.answers.slice(0, 20).map((x) => {
      const text = typeof x.text === "string" ? x.text.trim().slice(0, 2000) : "";
      const selected = Array.isArray(x.selected_option_ids)
        ? [...new Set(x.selected_option_ids.filter((s) => typeof s === "string"))].slice(0, 20)
        : [];
      if (!selected.length && !text) {
        throw new HttpError(400, "Each question needs an option or a reply.");
      }
      return {
        question_id: String(x.question_id),
        selected_option_ids: selected,
        ...(text ? { text } : {}),
      };
    }),
  };
}
