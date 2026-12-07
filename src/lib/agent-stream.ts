import "server-only";

import type { AgentResponseView } from "@fal-ai/client";
import { isAgentStopped, toSnapshot } from "./fal";
import { friendlyError } from "./guest";
import { db } from "./supabase";
import { persistSnapshotMedia } from "./storage";
import {
  statusFromSnapshot,
  type AgentSnapshot,
  type MediaKind,
  type MessageStatus,
  type StreamEvent,
} from "./types";

const encoder = new TextEncoder();
const PERSIST_EVERY_MS = 1500;

export function sseHeaders() {
  return {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };
}

interface PipeContext {
  guestId: string;
  threadId: string;
  assistantMessageId: string;
  /** The user's prompt, stored on each creation for the gallery. */
  prompt: string;
  /** Events to send before the agent starts (e.g. thread/message ids). */
  preamble?: StreamEvent[];
  /**
   * Starts (or re-attaches to) the agent observation. A new run must await
   * `accepted` before observing, so the responseId is durably stored first.
   */
  open: (hooks: {
    accepted: (r: AgentResponseView) => Promise<void>;
  }) => AsyncIterable<AgentResponseView>;
}

/**
 * Pipe Agent SDK snapshots to the browser as SSE while persisting them.
 *
 * If the browser disconnects we keep observing (up to the function's
 * maxDuration) so the final result still lands in the database. The agent
 * itself runs on fal regardless; /api/agent/resume re-attaches by responseId.
 */
export function pipeAgentToSSE(ctx: PipeContext): Response {
  let clientGone = false;
  const repo = db();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (ev: StreamEvent) => {
        if (clientGone) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
        } catch {
          clientGone = true;
        }
      };
      // Keep proxies from closing an idle connection while models render.
      const heartbeat = setInterval(() => {
        if (clientGone) return;
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clientGone = true;
        }
      }, 15000);

      ctx.preamble?.forEach(send);

      let last: AgentSnapshot | null = null;
      let lastPersist = 0;
      let lastSeq = -1;
      let conversationSaved = false;

      const persist = async (snap: AgentSnapshot, force = false) => {
        const now = Date.now();
        if (!force && now - lastPersist < PERSIST_EVERY_MS) return;
        lastPersist = now;
        await repo
          .updateMessage(ctx.assistantMessageId, {
            snapshot: snap,
            status: statusFromSnapshot(snap),
          })
          .catch((e) => console.error("[persist]", e));
      };

      try {
        const iterable = ctx.open({
          accepted: async (r) => {
            send({ type: "accepted", responseId: r.id });
            await repo
              .updateMessage(ctx.assistantMessageId, {
                response_id: r.id,
                status: "running",
              })
              .catch((e) => console.error("[accepted]", e));
            if (r.fal.conversation_id) {
              conversationSaved = true;
              await repo
                .updateThread(ctx.threadId, {
                  fal_conversation_id: r.fal.conversation_id,
                })
                .catch((e) => console.error("[accepted]", e));
            }
          },
        });

        for await (const view of iterable) {
          const snap = toSnapshot(view);
          if (snap.sequence_number < lastSeq) continue; // stale replay
          lastSeq = snap.sequence_number;
          last = snap;
          send({ type: "snapshot", snapshot: snap });

          if (!conversationSaved && snap.conversation_id) {
            conversationSaved = true;
            await repo
              .updateThread(ctx.threadId, {
                fal_conversation_id: snap.conversation_id,
              })
              .catch(() => {});
          }

          const stopped = isAgentStopped(view);
          await persist(snap, stopped || snap.artifacts.length > 0);
          if (snap.artifacts.length) await saveCreations(ctx, snap);
          if (stopped) break;
        }

        const status: MessageStatus = last ? statusFromSnapshot(last) : "failed";
        if (last) await persist(last, true);
        else
          await repo.updateMessage(ctx.assistantMessageId, { status: "failed" });
        send({ type: "done", snapshot: last, status });

        // Make media permanent: copy fal's (expiring) files into Supabase
        // Storage and point history + gallery at the copies. Runs after
        // "done" so the user isn't kept waiting.
        if (last && last.artifacts.length && status !== "waiting_for_input") {
          try {
            const { snapshot, copied } = await persistSnapshotMedia(last, ctx.guestId);
            if (copied.size) {
              await repo.updateMessage(ctx.assistantMessageId, { snapshot });
              for (const [artifactId, url] of copied) {
                await repo.setCreationUrl(ctx.guestId, artifactId, url).catch(() => {});
              }
            }
          } catch (e) {
            console.error("[storage] persist media", e);
          }
        }
      } catch (err) {
        const e = err as { message?: string; status?: number; lastResponse?: AgentResponseView };
        console.error("[agent-stream]", err);
        if (e.lastResponse) {
          last = toSnapshot(e.lastResponse);
          await persist(last, true);
        }
        send({
          type: "error",
          message: friendlyError(e.message ?? "Agent request failed", e.status),
        });
        // If we never got a response the message can't be resumed.
        if (!last) {
          await repo
            .updateMessage(ctx.assistantMessageId, { status: "failed" })
            .catch(() => {});
        }
      } finally {
        clearInterval(heartbeat);
        await repo.updateThread(ctx.threadId, {}).catch(() => {}); // bump updated_at
        if (!clientGone) {
          try {
            controller.close();
          } catch {}
        }
      }
    },
    cancel() {
      clientGone = true;
    },
  });

  return new Response(stream, { headers: sseHeaders() });
}

const saved = new Set<string>();

async function saveCreations(ctx: PipeContext, snap: AgentSnapshot) {
  const rows = snap.artifacts
    .filter((a) => a.kind === "media" && a.files?.length)
    .filter((a) => !saved.has(`${ctx.guestId}:${a.id}`))
    .map((a) => {
      const file =
        a.files!.find((f) => f.role === "primary" || f.role === "output") ??
        a.files![0];
      return {
        guest_id: ctx.guestId,
        thread_id: ctx.threadId,
        message_id: ctx.assistantMessageId,
        fal_artifact_id: a.id,
        media_type: (a.media_type ?? kindFromMime(file.mime_type)) as MediaKind,
        url: file.url,
        mime_type: file.mime_type ?? null,
        prompt: ctx.prompt.slice(0, 500) || null,
      };
    });
  if (!rows.length) return;
  try {
    await db().upsertCreations(rows);
    rows.forEach((r) => saved.add(`${r.guest_id}:${r.fal_artifact_id}`));
  } catch (e) {
    console.error("[creations]", e);
  }
}

function kindFromMime(mime?: string): MediaKind {
  if (!mime) return "file";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "file";
}
