"use client";

import type { Attachment, MediaKind } from "./types";

const DIRECT_FALLBACK_LIMIT = 4 * 1024 * 1024; // Vercel body limit headroom

export function kindOf(mime: string): MediaKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "file";
}

/**
 * Upload a file so the agent can read it. Bytes go straight from the browser
 * to fal storage via a presigned URL from /api/upload; the server only signs.
 * Small files fall back to a server-side upload if the direct PUT fails.
 */
export async function uploadFile(file: File): Promise<Attachment> {
  const contentType = file.type || "application/octet-stream";
  const base: Omit<Attachment, "url"> = {
    kind: kindOf(contentType),
    mimeType: contentType,
    name: file.name,
  };

  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, contentType, size: file.size }),
    });
    const data = await res.json();
    if (!res.ok) throw new HttpFail(data.error ?? "Upload failed", res.status);
    const put = await fetch(data.uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": contentType },
    });
    if (!put.ok) throw new Error(`Upload failed (${put.status})`);
    return { ...base, url: data.fileUrl };
  } catch (e) {
    // Validation errors (type/size/auth) are final.
    if (e instanceof HttpFail && e.status < 500) throw e;
    if (file.size > DIRECT_FALLBACK_LIMIT) throw e;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Upload failed");
    return { ...base, url: data.fileUrl };
  }
}

class HttpFail extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
