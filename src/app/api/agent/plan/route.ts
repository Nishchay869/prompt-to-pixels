import type { AgentResponseView } from "@fal-ai/client";
import { requireOwner } from "@/lib/auth";
import { agent, toSnapshot } from "@/lib/fal";
import { HttpError, jsonError } from "@/lib/guest";
import { db } from "@/lib/supabase";
import { statusFromSnapshot, type AgentBlockPart, type AgentSnapshot, type Message } from "@/lib/types";

/**
 * POST /api/agent/plan: editable plans (fal Agent SDK `agent.plans`).
 *
 * Body: { messageId, planId, action, expected_revision, title?, steps?, inputRequestId? }
 *  - action "save":    plans.update with the full edited step list.
 *  - action "run":     (optionally save, then) plans.run.
 *  - action "approve": (optionally save, then) approve the pending approval
 *                      for this plan; falls back to plans.run if the
 *                      approval no longer matches the edited revision.
 *  - action "reject":  reject the pending approval.
 *
 * A stale revision (409) returns { conflict: true, plan } with the latest
 * plan so the editor can reload it. Running may continue the same response
 * or start a new one; either way the client gets a message id to stream.
 */

interface StepInput {
  id?: string;
  label: string;
  endpoint_id?: string | null;
  model_pinned: boolean;
  requires_approval: boolean;
}

const ENDPOINT_RE = /^[\w.-]+(\/[\w.-]+){1,5}$/;

function validateSteps(raw: unknown): StepInput[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 50) {
    throw new HttpError(400, "A plan needs between 1 and 50 steps.");
  }
  const seen = new Set<string>();
  return raw.map((s, i) => {
    const step = (s ?? {}) as Record<string, unknown>;
    const label = typeof step.label === "string" ? step.label.trim() : "";
    if (!label || label.length > 500) throw new HttpError(400, `Step ${i + 1} needs a description (up to 500 characters).`);
    const id = typeof step.id === "string" && step.id ? step.id : undefined;
    if (id) {
      if (seen.has(id)) throw new HttpError(400, "Duplicate step ids.");
      seen.add(id);
    }
    const endpoint =
      typeof step.endpoint_id === "string" && ENDPOINT_RE.test(step.endpoint_id) ? step.endpoint_id : undefined;
    const pinned = step.model_pinned === true && Boolean(endpoint);
    return {
      ...(id ? { id } : {}),
      label,
      ...(endpoint ? { endpoint_id: endpoint } : {}),
      model_pinned: pinned,
      requires_approval: step.requires_approval === true,
    };
  });
}

const status = (e: unknown) =>
  typeof e === "object" && e && "status" in e && typeof (e as { status: unknown }).status === "number"
    ? (e as { status: number }).status
    : undefined;

/** Swap the updated plan block into the stored snapshot. */
function withPlan(snap: AgentSnapshot, plan: AgentBlockPart): AgentSnapshot {
  return {
    ...snap,
    output: snap.output.map((item) =>
      item.type === "message"
        ? { ...item, content: item.content.map((c) => (c.type === "fal.block" && c.id === plan.id ? plan : c)) }
        : item,
    ),
  };
}

export async function POST(req: Request) {
  try {
    const owner = await requireOwner();
    const body = ((await req.json().catch(() => null)) ?? {}) as {
      messageId?: string;
      planId?: string;
      action?: "save" | "run" | "approve" | "reject";
      expected_revision?: number;
      title?: string;
      steps?: unknown;
      inputRequestId?: string;
    };
    const { messageId, planId, action } = body;
    if (!messageId || !planId || !action || !["save", "run", "approve", "reject"].includes(action)) {
      throw new HttpError(400, "messageId, planId and a valid action are required.");
    }
    if (typeof body.expected_revision !== "number") throw new HttpError(400, "expected_revision is required.");

    const repo = db();
    const message = await repo.getMessage(owner, messageId);
    if (!message?.snapshot || !message.response_id) throw new HttpError(404, "Message not found.");
    const conversation = message.snapshot.conversation_id;
    const a = agent();
    let revision = body.expected_revision;
    let snapshot = message.snapshot;

    const conflict = async () => {
      const plan = (await a.plans.retrieve(planId, { conversation })) as unknown as AgentBlockPart;
      snapshot = withPlan(snapshot, plan);
      await repo.updateMessage(message.id, { snapshot });
      return Response.json(
        { conflict: true, plan, error: "This plan changed in the meantime. The latest version is loaded; reapply your edits." },
        { status: 409 },
      );
    };

    // 1) Save edits (also the first step of run/approve when steps are sent).
    if (body.steps !== undefined && action !== "reject") {
      const steps = validateSteps(body.steps);
      const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 120) : undefined;
      try {
        const plan = (await a.plans.update(planId, {
          conversation,
          expected_revision: revision,
          ...(title ? { title } : {}),
          steps: steps.map((s) => ({ ...s, endpoint_id: s.endpoint_id ?? null })),
        })) as unknown as AgentBlockPart;
        revision = plan.revision;
        snapshot = withPlan(snapshot, plan);
        await repo.updateMessage(message.id, { snapshot });
        if (action === "save") return Response.json({ plan, snapshot });
      } catch (e) {
        if (status(e) === 409) return conflict();
        throw e;
      }
    }
    if (action === "save") throw new HttpError(400, "Nothing to save.");

    // 2) Reject the pending approval.
    if (action === "reject") {
      if (!body.inputRequestId) throw new HttpError(400, "inputRequestId is required to reject.");
      const view = await a.responses.answer(
        message.response_id,
        { input_request_id: body.inputRequestId, answer: { kind: "approval", decision: "reject" } },
        { idempotencyKey: `plan-reject:${message.id}:${body.inputRequestId}` },
      );
      return Response.json(await adopt(view, message));
    }

    // 3) Approve the pending approval for this plan, or run the plan.
    let view: AgentResponseView | null = null;
    if (action === "approve" && body.inputRequestId) {
      try {
        view = await a.responses.answer(
          message.response_id,
          { input_request_id: body.inputRequestId, answer: { kind: "approval", decision: "approve" } },
          { idempotencyKey: `plan-approve:${message.id}:${body.inputRequestId}:${revision}` },
        );
      } catch (e) {
        // The approval may refer to the pre-edit revision; run the plan instead.
        if (![400, 404, 409, 422].includes(status(e) ?? 0)) throw e;
      }
    }
    if (!view) {
      try {
        view = await a.plans.run(
          planId,
          { conversation, expected_revision: revision },
          { idempotencyKey: `plan-run:${planId}:${revision}:${message.id}` },
        );
      } catch (e) {
        if (status(e) === 409) return conflict();
        throw e;
      }
    }
    return Response.json(await adopt(view, message));
  } catch (err) {
    return jsonError(err);
  }
}

/**
 * Attach the response to the chat: same response id → update that message;
 * new response id → add a new assistant message bound to it.
 */
async function adopt(view: AgentResponseView, message: Message) {
  const repo = db();
  const snapshot = toSnapshot(view);
  const msgStatus = statusFromSnapshot(snapshot);
  if (view.id === message.response_id) {
    await repo.updateMessage(message.id, { snapshot, status: msgStatus });
    return { messageId: message.id, snapshot };
  }
  const created = await repo.insertMessage({
    thread_id: message.thread_id,
    role: "assistant",
    text: "",
    status: msgStatus,
  });
  await repo.updateMessage(created.id, { response_id: view.id, snapshot, status: msgStatus });
  return {
    messageId: created.id,
    message: { ...created, response_id: view.id, snapshot, status: msgStatus },
  };
}
