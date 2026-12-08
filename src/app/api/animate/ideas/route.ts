import { suggestMotion } from "@/lib/animate";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";

export const maxDuration = 60;

/** POST /api/animate/ideas { imageUrl } → { kind, subject, ideas[] } */
export async function POST(req: Request) {
  try {
    await requireOwner();
    agent(); // clear error if FAL_KEY is missing
    const body = (await req.json().catch(() => null)) as { imageUrl?: unknown } | null;
    return Response.json(await suggestMotion(body?.imageUrl as string));
  } catch (err) {
    return jsonError(err);
  }
}
