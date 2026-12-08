/** Shared between the Enhance API routes and the Enhance studio UI. */

export interface EnhanceOption {
  label: string;
  /** Instruction sent to the image editor; empty means "leave unchanged". */
  instruction: string;
}

export interface EnhanceQuestion {
  id: string;
  question: string;
  why: string;
  options: EnhanceOption[];
}

export interface EnhanceAnalysis {
  subject: string;
  summary: string;
  issues: string[];
  questions: EnhanceQuestion[];
}

export interface EnhanceRequest {
  imageUrl: string;
  width: number;
  height: number;
  instructions: string[];
  extra: string;
  /** Requested upscale factor: 0/1 = none, 2 or 4. */
  upscale: number;
  /**
   * "retouch" (default) keeps the photo as is and applies small fixes;
   * "template" sends the instruction unwrapped so it can restyle the photo.
   */
  mode?: "retouch" | "template";
  /** Image editor to use (an EDIT_MODELS id); the default when missing. */
  model?: string;
}

export interface EnhanceResult {
  url: string;
  width: number;
  height: number;
  steps: string[];
}

export type EnhanceEvent =
  | { type: "stage"; stage: "edit" | "upscale"; label: string }
  | { type: "done"; result: EnhanceResult }
  | { type: "error"; message: string };

/** Upscale never goes past this many pixels on the long side. */
export const MAX_LONG_SIDE = 4096;

/** The factor actually used: capped so the long side stays under MAX_LONG_SIDE. 0 = none. */
export function upscaleFactor(width: number, height: number, requested: number) {
  if (!requested || requested <= 1 || !width || !height) return 0;
  const cap = MAX_LONG_SIDE / Math.max(width, height);
  const f = Math.floor(Math.min(requested, cap) * 10) / 10;
  return f >= 1.2 ? f : 0;
}
