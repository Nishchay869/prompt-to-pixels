import { animateStatus } from "@/lib/animate";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";

/** GET /api/animate/status?id=<requestId> → AnimateStatus */
export async function GET(req: Request) {
  try {
    await requireOwner();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    return Response.json(await animateStatus(id), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return jsonError(err);
  }
}
