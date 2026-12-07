import { sanitizeOptions } from "./presets";
import type { Skill } from "./types";

/** Starter skills everyone has; users can duplicate and edit them. */
export const BUILTIN_SKILLS: Skill[] = [
  {
    id: "builtin:product-hero",
    name: "Product hero shot",
    description: "Premium studio photo of a product, 3:4 portrait for social.",
    prompt: "A premium studio product photo of my product on a sculptural plinth, soft rim light, warm neutral backdrop",
    options: { intent: "image", styleId: "studio", prefs: { aspect_ratio: "3:4" } },
    needs_media: false,
    builtin: true,
  },
  {
    id: "builtin:animate",
    name: "Animate my image",
    description: "Turns an attached image into a short cinematic clip.",
    prompt: "Animate this image into a 5-second clip with a slow cinematic push-in and subtle natural motion",
    options: { intent: "video", styleId: "cinematic", prefs: { duration: 5 } },
    needs_media: true,
    builtin: true,
  },
  {
    id: "builtin:jingle",
    name: "Brand jingle",
    description: "A short upbeat music sting for ads and reels.",
    prompt: "A 10-second upbeat, modern brand jingle with a catchy hook, suitable for a social ad",
    options: { intent: "audio" },
    needs_media: false,
    builtin: true,
  },
  {
    id: "builtin:to-3d",
    name: "Image to 3D",
    description: "Builds a 3D model (GLB) from an attached product photo.",
    prompt: "Create a clean 3D model of the main object in this image",
    options: { intent: "3d" },
    needs_media: true,
    builtin: true,
  },
];

export function validateSkill(input: unknown):
  | { ok: true; value: Pick<Skill, "name" | "description" | "prompt" | "options" | "needs_media"> }
  | { ok: false; error: string } {
  const b = (input ?? {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 60) : "";
  const prompt = typeof b.prompt === "string" ? b.prompt.trim().slice(0, 4000) : "";
  const description = typeof b.description === "string" ? b.description.trim().slice(0, 200) : "";
  if (!name) return { ok: false, error: "Give the skill a name." };
  if (!prompt) return { ok: false, error: "Add the prompt this skill should run." };
  // Store only sanitised option values: same rules as a normal send.
  const options = sanitizeOptions(b.options) as unknown as Record<string, unknown>;
  return {
    ok: true,
    value: { name, description, prompt, options, needs_media: b.needs_media === true },
  };
}
