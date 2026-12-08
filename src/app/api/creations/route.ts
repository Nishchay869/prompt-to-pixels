import { HttpError, jsonError } from "@/lib/guest";
import { requireOwner, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { isFalHosted } from "@/lib/fal-hosted";
import { saveStudioCreation } from "@/lib/creations";


/** GET /api/creations: the guest's generated media for the gallery drawer. */
export async function GET() {
  try {
    const guestId = await requireOwner(); // owner: user id or guest id
    const creations = (await db().listCreations(guestId)).map((c) =>
      // Studio results have no chat to open (some sit in the hidden studio chat).
      c.fal_artifact_id.startsWith("studio-") ? { ...c, thread_id: null, message_id: null } : c,
    );
    return Response.json({ creations });
  } catch (err) {
    return jsonError(err);
  }
}

/**
 * POST /api/creations { url, prompt }: save something made in the browser
 * (a collage) to "My creations". Only files uploaded to fal storage by this
 * app are accepted; they are copied to permanent storage.
 */
export async function POST(req: Request) {
  try {
    const ownerId = await requireUser();
    const b = (await req.json().catch(() => null)) as { url?: unknown; prompt?: unknown } | null;
    const url = typeof b?.url === "string" ? b.url : "";
    if (!/^https:\/\//.test(url) || !isFalHosted(url)) throw new HttpError(400, "Upload the image first.");
    const saved = await saveStudioCreation({
      ownerId,
      key: crypto.randomUUID(),
      url,
      mediaType: "image",
      mimeType: "image/png",
      prompt: typeof b?.prompt === "string" ? b.prompt.slice(0, 300) : "Collage",
    });
    return Response.json({ url: saved });
  } catch (err) {
    return jsonError(err);
  }
}
