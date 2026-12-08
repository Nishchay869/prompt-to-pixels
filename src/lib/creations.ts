import "server-only";

import { db, STUDIO_THREAD_TITLE, type Repo } from "./supabase";
import { copyToStorage } from "./storage";
import type { MediaKind } from "./types";

/**
 * Save a studio result (Enhance, Templates, Animate, 3D) to "My creations".
 *
 * Chat results are saved by agent-stream.ts against their thread; studio
 * results have no chat, so thread_id and message_id are null. Databases that
 * still require a chat get a hidden "studio" chat instead (never listed in the
 * sidebar). The file is copied to Supabase Storage first because fal's links
 * expire.
 *
 * Never throws: a failed save must not lose the result the user is looking
 * at. Returns the permanent URL when the copy worked, otherwise the original.
 */
export async function saveStudioCreation(input: {
  ownerId: string;
  /** Stable id for this result, so saving twice (e.g. repeated polls) is a no-op. */
  key: string;
  url: string;
  mediaType: MediaKind;
  mimeType?: string;
  prompt: string;
}): Promise<string> {
  const artifactId = `studio-${input.key}`.slice(0, 200);
  const url = (await copyToStorage(input.url, input.ownerId, artifactId, input.mimeType)) ?? input.url;
  const row = {
    guest_id: input.ownerId,
    fal_artifact_id: artifactId,
    media_type: input.mediaType,
    url,
    mime_type: input.mimeType ?? null,
    prompt: input.prompt.slice(0, 500) || null,
  };
  const repo = db();
  try {
    try {
      await repo.upsertCreations([{ ...row, thread_id: null, message_id: null }]);
    } catch (e) {
      // Database still on the old schema (thread_id/message_id NOT NULL):
      // file it under the owner's hidden studio chat instead.
      if (!/null value|not-null/i.test(e instanceof Error ? e.message : String(e))) throw e;
      const home = await studioHome(repo, input.ownerId);
      await repo.upsertCreations([{ ...row, thread_id: home.threadId, message_id: home.messageId }]);
    }
  } catch (e) {
    console.error("[creations] save studio result", e instanceof Error ? e.message : e);
  }
  return url;
}

const homes = new Map<string, Promise<{ threadId: string; messageId: string }>>();

/** The owner's hidden studio chat (and its one message), created on first use. */
function studioHome(repo: Repo, ownerId: string) {
  let p = homes.get(ownerId);
  if (!p) {
    p = (async () => {
      const thread =
        (await repo.findThreadByTitle(ownerId, STUDIO_THREAD_TITLE)) ??
        (await repo.createThread(ownerId, STUDIO_THREAD_TITLE));
      const message =
        (await repo.listMessages(thread.id))[0] ??
        (await repo.insertMessage({ thread_id: thread.id, role: "assistant", text: "", status: "completed" }));
      return { threadId: thread.id, messageId: message.id };
    })();
    p.catch(() => homes.delete(ownerId));
    homes.set(ownerId, p);
  }
  return p;
}
