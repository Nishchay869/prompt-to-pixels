import "server-only";

import { fal, isMock } from "./fal";
import { HttpError } from "./guest";
import { nearestRatio, type Anchor, type ExtendRatio } from "./extend-ratios";

/**
 * Extend a photo outward to a new aspect ratio (outpainting) with Nano Banana
 * 2 Edit, one of the models this app's fal key can use. The model takes a
 * fixed set of shapes (extend-ratios.ts), so any ratio snaps to the nearest.
 */
const ENDPOINT = "fal-ai/nano-banana-2/edit";

interface ExtendRequest {
  imageUrl: string;
  width: number;
  height: number;
  ratioW: number;
  ratioH: number;
  /** Where the original sits in the new frame. */
  anchor: Anchor;
  /** Extra room on top of the shape change, 0-0.6 (zoom out). */
  room: number;
  /** Optional hint for what to paint in the new area. */
  prompt: string;
}

const PLACE: Record<Anchor, string> = {
  center: "centred in the new frame, with new scene added evenly around it",
  left: "against the left edge of the new frame, with new scene added to the right",
  right: "against the right edge of the new frame, with new scene added to the left",
  top: "against the top edge of the new frame, with new scene added below",
  bottom: "against the bottom edge of the new frame, with new scene added above",
};

export async function extendImage(req: ExtendRequest) {
  if (!/^https:\/\//.test(req.imageUrl)) throw new HttpError(400, "Upload a photo first.");
  const [w, h] = nearestRatio(req.ratioW, req.ratioH);
  if (isMock()) {
    await new Promise((r) => setTimeout(r, 2000));
    return { url: req.imageUrl, width: req.width, height: req.height, ratio: `${w}:${h}` };
  }
  const prompt = [
    `Outpaint this photo to a ${w}:${h} frame. Do not crop or squash it: keep every existing part of the photo exactly as it is, at the same scale, ${PLACE[req.anchor]}.`,
    req.room > 0 ? `Zoom out so roughly ${Math.round(req.room * 100)}% more of the surrounding scene is visible.` : "",
    "Continue the scene naturally beyond the original edges with matching light, perspective, colour and grain, so no seam is visible.",
    req.prompt ? `In the new area: ${req.prompt}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const res = await fal().subscribe(ENDPOINT, {
    input: {
      prompt,
      image_urls: [req.imageUrl],
      // nearestRatio only returns shapes from EXTEND_RATIOS.
      aspect_ratio: `${w}:${h}` as ExtendRatio,
      output_format: "png",
      num_images: 1,
    },
  });
  const img = (res.data as { images?: Array<{ url?: string; width?: number; height?: number }> }).images?.[0];
  if (!img?.url) throw new Error("The extended picture came back empty. Try again.");
  return { url: img.url, width: img.width ?? 0, height: img.height ?? 0, ratio: `${w}:${h}` };
}
