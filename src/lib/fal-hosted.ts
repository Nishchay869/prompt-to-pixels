import "server-only";

import { fal } from "./fal";
import { HttpError } from "./guest";

/**
 * fal's agent only accepts attachment URLs on fal's own storage
 * ("Attachment URL not allowed" otherwise). Uploads already go there, but
 * saved creations live in our Supabase bucket, so they are copied to fal
 * storage before being sent. The chat keeps showing the permanent copy.
 */
export function isFalHosted(url: string) {
  try {
    const host = new URL(url).hostname;
    return host === "fal.media" || host.endsWith(".fal.media") || host === "fal.ai" || host.endsWith(".fal.ai");
  } catch {
    return false;
  }
}

const MAX_BYTES = 200 * 1024 * 1024;
/** Same file reused many times only uploads once per server process. */
const copies = new Map<string, Promise<string>>();

/** A fal-storage URL with the same file as `url`. */
export function toFalUrl(url: string): Promise<string> {
  if (isFalHosted(url)) return Promise.resolve(url);
  let p = copies.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new HttpError(400, "Couldn't read that attachment. Try uploading it again.");
      if (Number(res.headers.get("content-length")) > MAX_BYTES) {
        throw new HttpError(413, "That attachment is too large (200 MB max).");
      }
      return fal().storage.upload(await res.blob());
    })();
    p.catch(() => copies.delete(url));
    copies.set(url, p);
  }
  return p;
}
