import { runEnhance } from "@/lib/enhance";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import type { EnhanceEvent, EnhanceRequest } from "@/lib/enhance-types";

// Retouch + upscale can take a couple of minutes.
export const maxDuration = 300;

/**
 * POST /api/enhance/run  EnhanceRequest
 * Streams newline-delimited JSON EnhanceEvents: stage updates, then `done`
 * with the final image (or `error`).
 */
export async function POST(req: Request) {
  try {
    await requireOwner();
    agent();
    const body = (await req.json().catch(() => null)) as Partial<EnhanceRequest> | null;
    const request: EnhanceRequest = {
      imageUrl: String(body?.imageUrl ?? ""),
      width: clampInt(body?.width, 1, 20000),
      height: clampInt(body?.height, 1, 20000),
      instructions: Array.isArray(body?.instructions)
        ? body.instructions.filter((s): s is string => typeof s === "string").map((s) => s.slice(0, 400))
        : [],
      extra: typeof body?.extra === "string" ? body.extra : "",
      upscale: [0, 1, 2, 4].includes(Number(body?.upscale)) ? Number(body?.upscale) : 0,
      mode: body?.mode === "template" ? "template" : "retouch",
    };

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (e: EnhanceEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        try {
          await runEnhance(request, send);
        } catch (err) {
          const res = jsonError(err);
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          send({ type: "error", message: data.error ?? "Enhancement failed." });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (err) {
    return jsonError(err);
  }
}

function clampInt(v: unknown, min: number, max: number) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}
