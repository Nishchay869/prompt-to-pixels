import { status3d } from "@/lib/object3d";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { saveStudioCreation } from "@/lib/creations";

/** GET /api/object3d/status?id=<requestId> → Object3dStatus */
export async function GET(req: Request) {
  try {
    const ownerId = await requireOwner();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    const status = await status3d(id);
    if (status.state === "done") {
      // Keyed by the job id, so a repeated poll doesn't add it twice.
      status.glbUrl = await saveStudioCreation({
        ownerId,
        key: `3d-${id}`,
        url: status.glbUrl,
        mediaType: "3d",
        mimeType: "model/gltf-binary",
        prompt: "3D model",
      });
    }
    return Response.json(status, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return jsonError(err);
  }
}
