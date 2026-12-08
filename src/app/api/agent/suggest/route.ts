import { followUpsFor } from "@/lib/followups";
import { jsonError } from "@/lib/guest";
import { requireUser } from "@/lib/auth";

export const maxDuration = 30;

const KINDS = ["image", "video", "audio", "3d", "file"];

/**
 * POST /api/agent/suggest { prompt, reply, kinds[] } → { program }
 * Next-step suggestions for a finished reply, as OpenUI Lang (see
 * components/openui/followup-spec.ts).
 */
export async function POST(req: Request) {
  try {
    await requireUser();
    const b = (await req.json().catch(() => null)) as { prompt?: unknown; reply?: unknown; kinds?: unknown } | null;
    const program = await followUpsFor({
      prompt: typeof b?.prompt === "string" ? b.prompt.slice(0, 1000) : "",
      reply: typeof b?.reply === "string" ? b.reply.slice(0, 1500) : "",
      kinds: Array.isArray(b?.kinds) ? [...new Set(b.kinds.filter((k): k is string => KINDS.includes(k as string)))] : [],
    });
    return Response.json({ program });
  } catch (err) {
    return jsonError(err);
  }
}
