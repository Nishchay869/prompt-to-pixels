import "server-only";

import { fal, isMock } from "./fal";
import { HttpError } from "./guest";

/**
 * Extend a photo outward to any aspect ratio (outpainting) with Bria Expand.
 * The original keeps its pixels and size; the canvas grows around it to the
 * target ratio, and the model paints the new area to match.
 */
const ENDPOINT = "fal-ai/bria/expand";
/** Bria's canvas limit per side. */
const MAX_SIDE = 5000;

export type Anchor = "center" | "top" | "bottom" | "left" | "right";
export const ANCHORS: Anchor[] = ["center", "top", "bottom", "left", "right"];

export interface ExtendRequest {
  imageUrl: string;
  width: number;
  height: number;
  /** Target ratio, e.g. 16 and 9. */
  ratioW: number;
  ratioH: number;
  /** Where the original sits on the new canvas. */
  anchor: Anchor;
  /** Extra room on top of the ratio change, 0-0.6 (zoom out). */
  room: number;
  /** Optional hint for what to paint in the new area. */
  prompt: string;
}

/** The canvas the original is placed on, and where. Exported for tests. */
export function canvasFor(r: Pick<ExtendRequest, "width" | "height" | "ratioW" | "ratioH" | "anchor" | "room">) {
  const target = r.ratioW / r.ratioH;
  const grow = 1 + Math.min(0.6, Math.max(0, r.room));
  // Smallest canvas with the target ratio that holds the image, then zoomed out.
  let cw = Math.max(r.width, r.height * target) * grow;
  let ch = cw / target;
  if (ch < r.height * grow) {
    ch = r.height * grow;
    cw = ch * target;
  }
  cw = Math.round(cw);
  ch = Math.round(ch);
  if (cw > MAX_SIDE || ch > MAX_SIDE) {
    throw new HttpError(400, "That frame would be too big for this photo. Pick a ratio closer to the original, or less extra room.");
  }
  const freeX = cw - r.width;
  const freeY = ch - r.height;
  const x = r.anchor === "left" ? 0 : r.anchor === "right" ? freeX : Math.round(freeX / 2);
  const y = r.anchor === "top" ? 0 : r.anchor === "bottom" ? freeY : Math.round(freeY / 2);
  return { canvas: [cw, ch] as [number, number], location: [x, y] as [number, number] };
}

export async function extendImage(req: ExtendRequest): Promise<{ url: string; width: number; height: number }> {
  if (!/^https:\/\//.test(req.imageUrl)) throw new HttpError(400, "Upload a photo first.");
  const { canvas, location } = canvasFor(req);
  if (canvas[0] === req.width && canvas[1] === req.height) {
    throw new HttpError(400, "The photo already has that shape. Pick another ratio or add extra room.");
  }
  if (isMock()) {
    await new Promise((r) => setTimeout(r, 2000));
    return { url: req.imageUrl, width: canvas[0], height: canvas[1] };
  }
  const res = await fal().subscribe(ENDPOINT, {
    input: {
      image_url: req.imageUrl,
      canvas_size: canvas,
      original_image_size: [req.width, req.height],
      original_image_location: location,
      ...(req.prompt ? { prompt: req.prompt } : {}),
    },
  });
  const img = (res.data as { image?: { url?: string; width?: number; height?: number } }).image;
  if (!img?.url) throw new Error("The extended picture came back empty. Try again.");
  return { url: img.url, width: img.width ?? canvas[0], height: img.height ?? canvas[1] };
}
