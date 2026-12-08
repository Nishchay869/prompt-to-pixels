import { status3d } from "@/lib/object3d";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";

/** GET /api/object3d/status?id=<requestId> → Object3dStatus */
export async function GET(req: Request) {
  try {
    await requireOwner();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    return Response.json(await status3d(id), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return jsonError(err);
  }
}
