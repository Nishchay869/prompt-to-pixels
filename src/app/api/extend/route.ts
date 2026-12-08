import { extendImage } from "@/lib/extend";
import { ANCHORS, type Anchor } from "@/lib/extend-ratios";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireUser } from "@/lib/auth";
import { saveStudioCreation } from "@/lib/creations";

export const maxDuration = 120;

/**
 * POST /api/extend { imageUrl, width, height, ratioW, ratioH, anchor, room, prompt }
 * → { url, width, height }, saved to "My creations".
 */
export async function POST(req: Request) {
  try {
    const ownerId = await requireUser();
    agent();
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const ratioW = clamp(b?.ratioW, 1, 50);
    const ratioH = clamp(b?.ratioH, 1, 50);
    const result = await extendImage({
      imageUrl: String(b?.imageUrl ?? ""),
      width: clamp(b?.width, 16, 8000),
      height: clamp(b?.height, 16, 8000),
      ratioW,
      ratioH,
      anchor: ANCHORS.includes(b?.anchor as Anchor) ? (b?.anchor as Anchor) : "center",
      room: Math.min(0.6, Math.max(0, Number(b?.room) || 0)),
      prompt: typeof b?.prompt === "string" ? b.prompt.trim().slice(0, 500) : "",
    });
    const url = await saveStudioCreation({
      ownerId,
      key: crypto.randomUUID(),
      url: result.url,
      mediaType: "image",
      prompt: `Extended to ${result.ratio}`,
    });
    return Response.json({ ...result, url });
  } catch (err) {
    return jsonError(err);
  }
}

function clamp(v: unknown, min: number, max: number) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}
