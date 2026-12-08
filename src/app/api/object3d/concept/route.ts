import { conceptFor } from "@/lib/object3d";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireUser } from "@/lib/auth";
import { pickModel } from "@/lib/image-models";
import { saveStudioCreation } from "@/lib/creations";

export const maxDuration = 120;

/** POST /api/object3d/concept { idea, details[], model? } → { imageUrl, prompt } */
export async function POST(req: Request) {
  try {
    const ownerId = await requireUser();
    agent();
    const b = (await req.json().catch(() => null)) as { idea?: unknown; details?: unknown; model?: unknown } | null;
    const details = Array.isArray(b?.details)
      ? b.details.filter((d): d is string => typeof d === "string").map((d) => d.slice(0, 300))
      : [];
    const model = pickModel("text-to-image", b?.model).id;
    const concept = await conceptFor(b?.idea as string, details, model);
    concept.imageUrl = await saveStudioCreation({
      ownerId,
      key: crypto.randomUUID(),
      url: concept.imageUrl,
      mediaType: "image",
      mimeType: "image/png",
      prompt: `3D concept: ${String(b?.idea ?? "").slice(0, 300)}`,
    });
    return Response.json(concept);
  } catch (err) {
    return jsonError(err);
  }
}
