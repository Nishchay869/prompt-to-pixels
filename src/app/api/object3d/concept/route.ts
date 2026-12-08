import { conceptFor } from "@/lib/object3d";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";

export const maxDuration = 120;

/** POST /api/object3d/concept { idea, details[] } → { imageUrl, prompt } */
export async function POST(req: Request) {
  try {
    await requireOwner();
    agent();
    const b = (await req.json().catch(() => null)) as { idea?: unknown; details?: unknown } | null;
    const details = Array.isArray(b?.details)
      ? b.details.filter((d): d is string => typeof d === "string").map((d) => d.slice(0, 300))
      : [];
    return Response.json(await conceptFor(b?.idea as string, details));
  } catch (err) {
    return jsonError(err);
  }
}
