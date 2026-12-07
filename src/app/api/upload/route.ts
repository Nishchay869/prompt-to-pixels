import { fal, hasFalKey } from "@/lib/fal";
import { HttpError, jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";


const MAX_BYTES = 200 * 1024 * 1024; // 200 MB
const ALLOWED = /^(image|video|audio)\//;

/**
 * POST /api/upload
 *
 * Two modes, so large videos never pass through a serverless function body
 * (Vercel caps those at ~4.5 MB):
 *
 *  1. JSON { fileName, contentType, size } → returns a presigned
 *     { uploadUrl, fileUrl }. The browser PUTs the bytes straight to fal
 *     storage and then sends fileUrl to the agent.
 *  2. multipart/form-data with `file` → the server uploads it and returns
 *     { fileUrl }. Fallback for small files.
 */
export async function POST(req: Request) {
  try {
    await requireOwner();
    if (!hasFalKey()) fal(); // throws the "FAL_KEY is not configured" error

    const type = req.headers.get("content-type") ?? "";

    if (type.includes("application/json")) {
      const { fileName, contentType, size } = (await req.json()) as {
        fileName?: string;
        contentType?: string;
        size?: number;
      };
      validate(contentType, size);
      const res = await fetch(
        "https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",
        {
          method: "POST",
          headers: {
            Authorization: `Key ${falCredentials()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            content_type: contentType,
            file_name: safeName(fileName, contentType!),
          }),
        },
      );
      if (!res.ok) {
        throw new HttpError(res.status, `Upload could not start (${res.status}).`);
      }
      const data = (await res.json()) as { upload_url: string; file_url: string };
      return Response.json({ uploadUrl: data.upload_url, fileUrl: data.file_url });
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "No file received.");
    validate(file.type, file.size);
    const fileUrl = await fal().storage.upload(file);
    return Response.json({ fileUrl });
  } catch (err) {
    return jsonError(err);
  }
}

function validate(contentType?: string, size?: number) {
  if (!contentType || !ALLOWED.test(contentType)) {
    throw new HttpError(415, "Only images, videos and audio can be uploaded.");
  }
  if (typeof size === "number" && size > MAX_BYTES) {
    throw new HttpError(413, "Files must be 200 MB or smaller.");
  }
}

function safeName(name: string | undefined, contentType: string) {
  const ext = contentType.split("/")[1]?.split(/[;+-]/)[0] ?? "bin";
  const base = (name ?? "").replace(/[^\w.\-]+/g, "_").slice(0, 100);
  return base || `${Date.now()}.${ext}`;
}

function falCredentials() {
  return (
    process.env.FAL_KEY ??
    `${process.env.FAL_KEY_ID}:${process.env.FAL_KEY_SECRET}`
  );
}
