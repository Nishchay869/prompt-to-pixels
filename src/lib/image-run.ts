import "server-only";

import { fal } from "./fal";
import { pickModel } from "./image-models";

/**
 * Run a listed image model. fal models name their inputs differently
 * (image_urls vs image_url, aspect_ratio vs image_size), so each one gets its
 * own input here; all of them return { images: [{ url, width?, height? }] }.
 */
export interface GeneratedImage {
  url: string;
  width?: number;
  height?: number;
}

/** Edit `imageUrl` following `prompt`, keeping its aspect ratio. */
export async function editImage(modelId: unknown, prompt: string, imageUrl: string): Promise<GeneratedImage> {
  const { id } = pickModel("edit", modelId);
  const base = { prompt, num_images: 1 };
  let input: Record<string, unknown>;
  switch (id) {
    case "openai/gpt-image-2/edit":
      input = { ...base, image_urls: [imageUrl], image_size: "auto", output_format: "png" };
      break;
    default: // fal-ai/nano-banana/edit, fal-ai/nano-banana-2/edit
      input = { ...base, image_urls: [imageUrl], aspect_ratio: "auto", output_format: "png" };
  }
  return firstImage(id, input, "The editor returned no image.");
}

/** Draw a square image from `prompt`. */
export async function squareImage(modelId: unknown, prompt: string): Promise<GeneratedImage> {
  const { id } = pickModel("text-to-image", modelId);
  const base = { prompt, num_images: 1 };
  let input: Record<string, unknown>;
  switch (id) {
    case "openai/gpt-image-2":
    case "fal-ai/flux/dev":
    case "fal-ai/flux/schnell":
      input = { ...base, image_size: "square_hd", output_format: "png" };
      break;
    default: // fal-ai/nano-banana, fal-ai/nano-banana-2
      input = { ...base, aspect_ratio: "1:1", output_format: "png" };
  }
  return firstImage(id, input, "The picture came back empty. Try again.");
}

async function firstImage(id: string, input: Record<string, unknown>, emptyMessage: string) {
  const res = await fal().subscribe(id, { input });
  const img = (res.data as { images?: GeneratedImage[] }).images?.[0];
  if (!img?.url) throw new Error(emptyMessage);
  return img;
}
