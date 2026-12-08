import { animateStatus } from "@/lib/animate";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { saveStudioCreation } from "@/lib/creations";

/** GET /api/animate/status?id=<requestId> → AnimateStatus */
export async function GET(req: Request) {
  try {
    const ownerId = await requireOwner();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    const status = await animateStatus(id);
    if (status.state === "done") {
      // Keyed by the job id, so a repeated poll doesn't add it twice.
      status.videoUrl = await saveStudioCreation({
        ownerId,
        key: `animate-${id}`,
        url: status.videoUrl,
        mediaType: "video",
        mimeType: "video/mp4",
        prompt: "Animated from a photo",
      });
    }
    return Response.json(status, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return jsonError(err);
  }
}
