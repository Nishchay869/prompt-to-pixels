/**
 * Image models the studios (Enhance, Templates, 3D) let the user pick from.
 * Shared by the UI and the API routes. Each id has an input adapter in
 * image-run.ts, so only models listed here can be used: the API falls back to
 * the default for anything else.
 */

export interface ImageModel {
  /** fal endpoint id. */
  id: string;
  label: string;
  /** A few words on what it is good at. */
  note: string;
}

/** Edit an existing photo from a text instruction. */
export const EDIT_MODELS: readonly ImageModel[] = [
  { id: "fal-ai/nano-banana/edit", label: "Nano Banana", note: "Fast, keeps the product faithful" },
  { id: "fal-ai/nano-banana-2/edit", label: "Nano Banana 2", note: "Newer, sharper detail" },
  { id: "openai/gpt-image-2/edit", label: "GPT Image 2", note: "Follows long instructions well" },
];

/**
 * Draw a new image from a text prompt. Also the only image models the chat's
 * model picker offers (see /api/models).
 */
export const TEXT_TO_IMAGE_MODELS: readonly ImageModel[] = [
  { id: "fal-ai/nano-banana", label: "Nano Banana", note: "Fast, clean product renders" },
  { id: "fal-ai/nano-banana-2", label: "Nano Banana 2", note: "Newer, sharper detail" },
  { id: "openai/gpt-image-2", label: "GPT Image 2", note: "Best at text and layout" },
  { id: "fal-ai/flux/dev", label: "FLUX Dev", note: "Detailed, low cost" },
  { id: "fal-ai/flux/schnell", label: "FLUX Schnell", note: "Fastest, cheapest" },
];

export type ImageModelKind = "edit" | "text-to-image";

export function modelsFor(kind: ImageModelKind) {
  return kind === "edit" ? EDIT_MODELS : TEXT_TO_IMAGE_MODELS;
}

/** The listed model with this id, or the kind's default (the first one). */
export function pickModel(kind: ImageModelKind, id: unknown): ImageModel {
  const list = modelsFor(kind);
  return list.find((m) => m.id === id) ?? list[0];
}
