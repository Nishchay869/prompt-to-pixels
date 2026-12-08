import { analyzePhoto } from "@/lib/enhance";
import { agent } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";

export const maxDuration = 60;

/**
 * POST /api/enhance/analyze  { imageUrl }
 * → { subject, summary, issues[], questions[] }: what the photo needs, as
 * questions with suggested answers.
 */
export async function POST(req: Request) {
  try {
    await requireOwner();
    agent(); // fail fast with a clear message if FAL_KEY is missing
    const body = (await req.json().catch(() => null)) as { imageUrl?: unknown } | null;
    const analysis = await analyzePhoto(body?.imageUrl as string);
    return Response.json(analysis);
  } catch (err) {
    return jsonError(err);
  }
}
