import "server-only";

import { z } from "zod";
import { fal, isMock } from "./fal";
import { HttpError } from "./guest";
import type { AnimateIdeas, AnimateStart, AnimateStatus, AnimateStyle } from "./animate-types";

/**
 * Photo → video. A vision model suggests how the picture could move (in plain
 * words); the chosen motion is sent to an image-to-video model on fal's
 * queue, and the browser polls until the clip is ready.
 */
const VISION_MODEL = "google/gemini-3.8-flash";
const VIDEO_ENDPOINT = "fal-ai/kling-video/v2.5-turbo/pro/image-to-video";
const MOCK_VIDEO = "https://storage.googleapis.com/falserverless/model_tests/kling/kling-v2.5-turbo-pro-image-to-video-output.mp4";

const SYSTEM_PROMPT = `You help people turn one still picture into a short video.
Look at the picture and reply with JSON only, no prose, no code fences:
{
  "kind": "photo" | "anime" | "illustration" | "product",
  "subject": "what the picture shows, in under 8 simple words",
  "ideas": [
    { "label": "2-5 plain words a child could understand", "prompt": "a detailed motion description for a video model: what moves, how, and what the camera does" }
  ]
}
Rules:
- Give 4 ideas, best first. Each must fit THIS picture (its people, objects, setting).
- Mix subtle ideas (hair or clothes in the wind, blinking, light changing) with one camera move (slow push-in, orbit).
- Keep motion realistic for 5-10 seconds. Never change who or what is in the picture.
- Labels use everyday English, no jargon.`;

const ideasSchema = z.object({
  kind: z.enum(["photo", "anime", "illustration", "product"]).catch("photo"),
  subject: z.string().min(1).max(120),
  ideas: z
    .array(z.object({ label: z.string().min(1).max(50), prompt: z.string().min(1).max(600) }))
    .min(1)
    .max(5),
});

const STYLE_HINT: Record<AnimateStyle, string> = {
  keep: "Keep exactly the same look and art style as the picture.",
  cinematic: "Cinematic film look: smooth camera, gentle depth of field, rich natural colour.",
  anime: "Japanese anime look: clean line art, cel shading, expressive anime motion.",
  dreamy: "Soft, dreamy look: gentle glow, slow floaty motion, pastel light.",
};

/** What could move in this picture? */
export async function suggestMotion(imageUrl: string): Promise<AnimateIdeas> {
  assertImageUrl(imageUrl);
  if (isMock()) return MOCK_IDEAS;
  const result = await fal().subscribe("openrouter/router/vision", {
    input: {
      model: VISION_MODEL,
      image_urls: [imageUrl],
      system_prompt: SYSTEM_PROMPT,
      prompt: "Suggest how this picture could move. Reply with the JSON.",
      temperature: 0.4,
      max_tokens: 900,
    },
  });
  const raw = String((result.data as { output?: unknown }).output ?? "");
  const parsed = ideasSchema.safeParse(parseJson(raw));
  if (!parsed.success) {
    console.error("[animate] unparseable ideas", raw.slice(0, 400));
    return FALLBACK_IDEAS;
  }
  return parsed.data;
}

/** Queue the video job. Returns the fal request id to poll. */
export async function startAnimate(input: {
  imageUrl: string;
  motion: string;
  style: AnimateStyle;
  duration: 5 | 10;
  kind: AnimateIdeas["kind"];
}): Promise<AnimateStart> {
  assertImageUrl(input.imageUrl);
  const motion = input.motion.trim().slice(0, 800);
  if (!motion) throw new HttpError(400, "Say how the picture should move.");
  if (isMock()) return { requestId: `mock-${Date.now()}` };

  // Anime and drawings must stay drawn: say so unless the user asked to restyle.
  const keepDrawn =
    input.style === "keep" && input.kind !== "photo" && input.kind !== "product"
      ? "It is a drawing: keep it 2D and hand-drawn, do not make it photorealistic."
      : "";
  const prompt = [motion, STYLE_HINT[input.style], keepDrawn, "Smooth, natural motion. Faces and hands stay consistent."]
    .filter(Boolean)
    .join(" ");
  const { request_id } = await fal().queue.submit(VIDEO_ENDPOINT, {
    input: { image_url: input.imageUrl, prompt, duration: String(input.duration) as "5" | "10" },
  });
  return { requestId: request_id };
}

/** Where is the job? Returns the video URL once it's done. */
export async function animateStatus(requestId: string): Promise<AnimateStatus> {
  if (!/^[\w-]{6,80}$/.test(requestId)) throw new HttpError(400, "Unknown video job.");
  if (requestId.startsWith("mock-")) {
    const age = Date.now() - Number(requestId.slice(5));
    if (age < 3000) return { state: "waiting", position: 1 };
    if (age < 9000) return { state: "working" };
    return { state: "done", videoUrl: MOCK_VIDEO };
  }
  const status = await fal().queue.status(VIDEO_ENDPOINT, { requestId });
  if (status.status === "IN_QUEUE") return { state: "waiting", position: status.queue_position };
  if (status.status === "IN_PROGRESS") return { state: "working" };
  try {
    const result = await fal().queue.result(VIDEO_ENDPOINT, { requestId });
    const url = (result.data as { video?: { url?: string } }).video?.url;
    if (!url) return { state: "failed", message: "The video came back empty. Try again." };
    return { state: "done", videoUrl: url };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      state: "failed",
      message: /safety|nsfw|content/i.test(message)
        ? "This picture was blocked by the safety check. Try a different one."
        : "Making the video failed. Try again.",
    };
  }
}

function assertImageUrl(url: unknown): asserts url is string {
  if (typeof url !== "string" || !/^https:\/\//.test(url) || url.length > 2000) {
    throw new HttpError(400, "Add a photo first.");
  }
}

function parseJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

const FALLBACK_IDEAS: AnimateIdeas = {
  kind: "photo",
  subject: "Your picture",
  ideas: [
    { label: "Camera slowly moves closer", prompt: "Slow, smooth camera push-in towards the main subject; subtle natural movement in the scene." },
    { label: "Gentle wind", prompt: "A gentle breeze moves hair, clothes and leaves softly; the camera stays still." },
    { label: "Light changes slowly", prompt: "Soft sunlight slowly shifts across the scene, shadows move gently; very subtle motion." },
    { label: "Camera circles around", prompt: "The camera slowly orbits a little around the main subject, keeping it centred." },
  ],
};

const MOCK_IDEAS: AnimateIdeas = {
  kind: "photo",
  subject: "A woman in a knit sweater outside",
  ideas: [
    { label: "Hair moves in the wind", prompt: "A light breeze moves her hair and the knit sleeves; she blinks and looks towards the camera." },
    { label: "She walks towards you", prompt: "She takes a few relaxed steps towards the camera, trousers swaying naturally." },
    { label: "Camera slowly moves closer", prompt: "Slow cinematic push-in from full body to waist up; background softly blurs." },
    { label: "She turns and smiles", prompt: "She turns her head slightly and smiles, hand adjusting the hat brim." },
  ],
};
