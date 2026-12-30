import "server-only";

import sharp from "sharp";
import { fal, isMock } from "./fal";
import { HttpError } from "./guest";

/**
 * Brush-to-erase. The browser sends the user's brush strokes as a transparent
 * PNG (red where they painted). We lay the strokes over the original photo,
 * then ask Nano Banana 2 Edit to return the original with the painted areas
 * removed and filled in. Sending the marked copy as a second image (instead of
 * a mask_url) keeps us on a model this app's fal key can already use.
 */
const ENDPOINT = "fal-ai/nano-banana-2/edit";
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_MASK_CHARS = 4 * 1024 * 1024;

const PROMPT = [
  "Image 1 is a photo. Image 2 is the same photo with some areas painted over in solid red.",
  "Return image 1 with everything under the red paint removed: erase those objects, people, text or marks completely",
  "and fill the space with the surrounding background so it looks like they were never there,",
  "matching the light, shadows, texture, perspective and grain.",
  "Keep every unpainted part of the photo exactly the same: same framing, size, colours and details.",
  "The result must contain no red paint.",
].join(" ");

/** Only fetch images we produced or stored, never an arbitrary URL. */
function allowedHost(url: URL) {
  const host = url.hostname;
  if (host === "fal.media" || host.endsWith(".fal.media") || host.endsWith(".fal.run") || host.endsWith(".fal.ai")) {
    return true;
  }
  const supa = process.env.SUPABASE_URL;
  try {
    return Boolean(supa) && host === new URL(supa!).hostname;
  } catch {
    return false;
  }
}

export async function eraseImage(input: { imageUrl: string; mask: string }) {
  let url: URL;
  try {
    url = new URL(input.imageUrl);
  } catch {
    throw new HttpError(400, "That image can't be edited.");
  }
  if (url.protocol !== "https:" || !allowedHost(url)) throw new HttpError(400, "That image can't be edited.");

  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(input.mask);
  if (!m || input.mask.length > MAX_MASK_CHARS) throw new HttpError(400, "Brush over the area to erase first.");

  if (isMock()) {
    await new Promise((r) => setTimeout(r, 1500));
    return { url: input.imageUrl };
  }

  const res = await fetch(url, { redirect: "error" });
  if (!res.ok) throw new HttpError(502, "Couldn't load the image to edit. Try again.");
  const original = Buffer.from(await res.arrayBuffer());
  if (original.length > MAX_IMAGE_BYTES) throw new HttpError(413, "That image is too large to edit.");

  const meta = await sharp(original).metadata();
  if (!meta.width || !meta.height) throw new HttpError(400, "That image can't be edited.");
  const strokes = await sharp(Buffer.from(m[1], "base64"))
    .resize(meta.width, meta.height, { fit: "fill" })
    .png()
    .toBuffer();
  const marked = await sharp(original)
    .composite([{ input: strokes }])
    .jpeg({ quality: 88 })
    .toBuffer();

  const out = await fal().subscribe(ENDPOINT, {
    input: {
      prompt: PROMPT,
      image_urls: [url.toString(), `data:image/jpeg;base64,${marked.toString("base64")}`],
      aspect_ratio: "auto",
      output_format: "png",
      num_images: 1,
    },
  });
  const img = (out.data as { images?: Array<{ url?: string }> }).images?.[0];
  if (!img?.url) throw new Error("The edited picture came back empty. Try again.");
  return { url: img.url };
}
