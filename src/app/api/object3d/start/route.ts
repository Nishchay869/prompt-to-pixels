import { start3d } from "@/lib/object3d";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";

/** POST /api/object3d/start { imageUrl, lowPoly } → { requestId } */
export async function POST(req: Request) {
  try {
    await requireOwner();
    agent();
    const b = (await req.json().catch(() => null)) as { imageUrl?: unknown; lowPoly?: unknown } | null;
    return Response.json(await start3d(String(b?.imageUrl ?? ""), b?.lowPoly === true));
  } catch (err) {
    return jsonError(err);
  }
}
