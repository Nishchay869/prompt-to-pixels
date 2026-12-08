import { startAnimate } from "@/lib/animate";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import type { AnimateIdeas, AnimateStyle } from "@/lib/animate-types";

const STYLES: AnimateStyle[] = ["keep", "cinematic", "anime", "dreamy"];
const KINDS: AnimateIdeas["kind"][] = ["photo", "anime", "illustration", "product"];

/**
 * POST /api/animate/start { imageUrl, motion, style, duration, kind }
 * → { requestId }: poll /api/animate/status?id=… until it's done.
 */
export async function POST(req: Request) {
  try {
    await requireOwner();
    agent();
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const result = await startAnimate({
      imageUrl: String(b?.imageUrl ?? ""),
      motion: typeof b?.motion === "string" ? b.motion : "",
      style: STYLES.includes(b?.style as AnimateStyle) ? (b?.style as AnimateStyle) : "keep",
      duration: Number(b?.duration) === 10 ? 10 : 5,
      kind: KINDS.includes(b?.kind as AnimateIdeas["kind"]) ? (b?.kind as AnimateIdeas["kind"]) : "photo",
    });
    return Response.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
