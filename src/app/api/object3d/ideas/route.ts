import { ideasFor } from "@/lib/object3d";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";

export const maxDuration = 60;

/** POST /api/object3d/ideas { idea } → { title, understood, questions[], twists[] } */
export async function POST(req: Request) {
  try {
    await requireOwner();
    agent();
    const b = (await req.json().catch(() => null)) as { idea?: unknown } | null;
    return Response.json(await ideasFor(b?.idea as string));
  } catch (err) {
    return jsonError(err);
  }
}
