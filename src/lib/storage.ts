import "server-only";

import { adminClient } from "./supabase";
import type { AgentSnapshot } from "./types";

/**
 * Permanent copies of generated media.
 *
 * fal's CDN links can expire (`url_expires_at`), which would break chat
 * history and the gallery over time. After a run finishes we copy each media
 * file into a public Supabase Storage bucket and point the stored snapshot
 * and creation rows at the copy. In in-memory mode (no Supabase) this is a
 * no-op and fal's URLs are kept.
 */

export const BUCKET = "creations";
/** Supabase's default per-file limit on the free plan. */
const MAX_BYTES = 50 * 1024 * 1024;

let bucketReady: Promise<boolean> | null = null;

function ensureBucket(): Promise<boolean> {
  const sb = adminClient();
  if (!sb) return Promise.resolve(false);
  bucketReady ??= (async () => {
    const { data } = await sb.storage.getBucket(BUCKET);
    if (data) return true;
    const { error } = await sb.storage.createBucket(BUCKET, { public: true });
    // "already exists" races are fine.
    if (error && !/exist/i.test(error.message)) {
      console.error("[storage] create bucket", error.message);
      bucketReady = null;
      return false;
    }
    return true;
  })();
  return bucketReady;
}

/** True for URLs that already live in our bucket. */
export function isStoredUrl(url: string) {
  return url.includes(`/storage/v1/object/public/${BUCKET}/`);
}

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "model/gltf-binary": "glb",
  "model/gltf+json": "gltf",
};

async function download(url: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (url.startsWith("data:")) {
    const m = /^data:([^;,]+)(;base64)?,([\s\S]*)$/.exec(url);
    if (!m) return null;
    const bytes = m[2] ? Buffer.from(m[3], "base64") : Buffer.from(decodeURIComponent(m[3]));
    return { bytes: new Uint8Array(bytes), type: m[1] };
  }
  const res = await fetch(url);
  if (!res.ok) return null;
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES) return null;
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > MAX_BYTES) return null;
  return { bytes: buf, type: res.headers.get("content-type")?.split(";")[0] ?? "application/octet-stream" };
}

/**
 * Copy one file into Storage. Returns the public URL, or null when it
 * couldn't be copied (too large, download failed, no Supabase).
 */
export async function copyToStorage(
  url: string,
  ownerId: string,
  artifactId: string,
  mimeType?: string,
): Promise<string | null> {
  if (isStoredUrl(url)) return url;
  if (!(await ensureBucket())) return null;
  const sb = adminClient()!;
  try {
    const file = await download(url);
    if (!file) return null;
    const type = mimeType || file.type;
    const ext = EXT[type] ?? url.split("?")[0].split(".").pop()?.slice(0, 5) ?? "bin";
    const safeArtifact = artifactId.replace(/[^\w.-]/g, "_");
    const path = `${ownerId}/${safeArtifact}.${ext}`;
    const { error } = await sb.storage.from(BUCKET).upload(path, file.bytes, {
      contentType: type,
      upsert: true,
      cacheControl: "31536000",
    });
    if (error) {
      console.error("[storage] upload", error.message);
      return null;
    }
    return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  } catch (e) {
    console.error("[storage] copy", e);
    return null;
  }
}

/**
 * Copy every media file in a finished snapshot. Returns the snapshot with
 * URLs rewritten to the permanent copies, plus the artifact→URL mapping.
 */
export async function persistSnapshotMedia(
  snap: AgentSnapshot,
  ownerId: string,
): Promise<{ snapshot: AgentSnapshot; copied: Map<string, string> }> {
  const replacements = new Map<string, string>(); // old url -> new url
  const copied = new Map<string, string>(); // artifact id -> new url
  for (const a of snap.artifacts) {
    for (const f of a.files ?? []) {
      if (!f.url || isStoredUrl(f.url) || replacements.has(f.url)) continue;
      const stored = await copyToStorage(f.url, ownerId, `${a.id}-${f.role}`, f.mime_type);
      if (stored) {
        replacements.set(f.url, stored);
        if (!copied.has(a.id)) copied.set(a.id, stored);
      }
    }
  }
  if (!replacements.size) return { snapshot: snap, copied };
  const rewrite = <T>(value: T): T =>
    JSON.parse(JSON.stringify(value), (_k, v) =>
      typeof v === "string" && replacements.has(v) ? replacements.get(v) : v,
    );
  return { snapshot: rewrite(snap), copied };
}

/** Delete stored copies (by public URL). Ignores URLs not in our bucket. */
export async function removeStoredFiles(urls: string[]) {
  const sb = adminClient();
  if (!sb) return;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const paths = urls
    .filter((u) => u.includes(marker))
    .map((u) => decodeURIComponent(u.split(marker)[1].split("?")[0]));
  if (!paths.length) return;
  const { error } = await sb.storage.from(BUCKET).remove(paths);
  if (error) console.error("[storage] remove", error.message);
}
