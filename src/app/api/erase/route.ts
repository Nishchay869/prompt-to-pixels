import { eraseImage } from "@/lib/erase";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireUser } from "@/lib/auth";
import { saveStudioCreation } from "@/lib/creations";

export const maxDuration = 120;

/**
 * POST /api/erase { imageUrl, mask } → { url }, saved to "My creations".
 * `mask` is a PNG data URL of the user's brush strokes (red on transparent).
 */
export async function POST(req: Request) {
  try {
    const ownerId = await requireUser();
    agent();
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const result = await eraseImage({
      imageUrl: String(b?.imageUrl ?? ""),
      mask: String(b?.mask ?? ""),
    });
    const url = await saveStudioCreation({
      ownerId,
      key: crypto.randomUUID(),
      url: result.url,
      mediaType: "image",
      mimeType: "image/png",
      prompt: "Erased with brush",
    });
    return Response.json({ url });
  } catch (err) {
    return jsonError(err);
  }
}
