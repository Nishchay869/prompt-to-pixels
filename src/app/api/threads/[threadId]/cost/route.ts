import { requireOwner } from "@/lib/auth";
import { agent } from "@/lib/fal";
import { HttpError, jsonError } from "@/lib/guest";
import { db } from "@/lib/supabase";
import type { ChatCost } from "@/lib/types";

type Ctx = { params: Promise<{ threadId: string }> };

const NANO = 1_000_000_000;

/**
 * GET /api/threads/:id/cost: generation cost for one chat, from fal's
 * conversation summary (agent.conversations.generationSummary). Falls back
 * to the sum of stored per-run costs if the summary isn't available.
 */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const owner = await requireOwner();
    const { threadId } = await params;
    const repo = db();
    const thread = await repo.getThread(owner, threadId);
    if (!thread) throw new HttpError(404, "Chat not found.");

    const zero = { image: 0, video: 0, audio: 0, model3d: 0 };
    if (thread.fal_conversation_id) {
      try {
        const s = await agent().conversations.generationSummary(thread.fal_conversation_id);
        const body: ChatCost = {
          total: s.totalCostNanoUsd / NANO,
          counts: s.counts,
          costs: {
            image: s.costsNanoUsd.image / NANO,
            video: s.costsNanoUsd.video / NANO,
            audio: s.costsNanoUsd.audio / NANO,
            model3d: s.costsNanoUsd.model3d / NANO,
          },
          unpriced: s.unpricedRequestCount,
        };
        return Response.json(body);
      } catch (e) {
        console.warn("[cost] generationSummary unavailable", e);
      }
    }

    // Fallback: add up the per-run costs we stored.
    const messages = await repo.listMessages(thread.id);
    const total = messages.reduce((sum, m) => sum + (m.snapshot?.cost_usd ?? 0), 0);
    const body: ChatCost = { total, counts: zero, costs: zero, unpriced: 0 };
    return Response.json(body);
  } catch (err) {
    return jsonError(err);
  }
}
