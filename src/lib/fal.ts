import "server-only";

import {
  createFalClient,
  type AgentClient,
  isAgentStopped,
  type AgentResponseView,
  type FalClient,
} from "@fal-ai/client";
import { createMockAgent } from "./fal-mock";
import { HttpError } from "./guest";
import type { AgentSnapshot } from "./types";

/**
 * Server-only fal client. FAL_KEY never leaves the server: the browser talks
 * to our route handlers, which talk to fal.
 */
let client: FalClient | null = null;

export function hasFalKey() {
  return Boolean(
    process.env.FAL_KEY ||
      (process.env.FAL_KEY_ID && process.env.FAL_KEY_SECRET),
  );
}

export function fal(): FalClient {
  if (!hasFalKey()) {
    throw new HttpError(
      503,
      "FAL_KEY is not configured. Add it to .env.local (needs the AGENT permission preset).",
    );
  }
  if (!client) {
    client = createFalClient({
      credentials: process.env.FAL_KEY ?? undefined,
      suppressLocalCredentialsWarning: true,
    });
  }
  return client;
}

/** FAL_MOCK=1 swaps in a local test double (see fal-mock.ts). */
export const isMock = () => process.env.FAL_MOCK === "1";
let mockAgent: AgentClient | null = null;

export function agent(): AgentClient {
  if (isMock()) return (mockAgent ??= createMockAgent());
  return fal().agent;
}

export { isAgentStopped };

/**
 * Convert an SDK response view into a JSON-safe snapshot. The view's getters
 * (output_text, artifacts, pending_inputs) are not enumerable, so we copy them
 * explicitly.
 */
export function toSnapshot(r: AgentResponseView): AgentSnapshot {
  const cost = r.usage?.cost;
  return JSON.parse(
    JSON.stringify({
      id: r.id,
      status: r.status,
      phase: r.fal.phase,
      conversation_id: r.fal.conversation_id,
      sequence_number: r.fal.sequence_number,
      output: r.output,
      output_text: r.output_text,
      artifacts: r.artifacts,
      final_artifact_ids: r.fal.final_artifact_ids,
      pending_inputs: r.pending_inputs,
      pending_submission: r.fal.pending_submission,
      activities: (r.fal.activities ?? []).map((a) =>
        // Tool arguments/outputs can be large and contain raw model params;
        // the UI only needs labels and timing.
        a.kind === "tool"
          ? {
              id: a.id,
              turn_id: a.turn_id,
              label: a.label,
              status: a.status,
              started_at: a.started_at,
              ended_at: a.ended_at,
              duration_ms: a.duration_ms,
              kind: a.kind,
              node: a.node,
              name: a.name,
            }
          : a,
      ),
      error: r.error,
      cost_usd: cost?.settled ?? cost?.estimated ?? cost?.reserved ?? null,
      cost_kind:
        cost?.settled != null ? "settled" : cost?.estimated != null ? "estimated" : cost?.reserved != null ? "reserved" : null,
    }),
  );
}
