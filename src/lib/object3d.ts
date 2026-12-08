import "server-only";

import { z } from "zod";
import { fal, isMock } from "./fal";
import { HttpError } from "./guest";
import type { Object3dConcept, Object3dIdeas, Object3dStatus } from "./object3d-types";

/**
 * Idea → 3D object. A language model turns the idea into a few questions and
 * twists; an image model draws a clean concept; an image-to-3D model builds a
 * textured GLB on fal's queue. The turntable video is recorded in the browser.
 */
const TEXT_MODEL = "google/gemini-3.8-flash";
const IMAGE_ENDPOINT = "fal-ai/nano-banana";
const MODEL3D_ENDPOINT = "fal-ai/hunyuan3d-v3/image-to-3d";

const MOCK_IMAGE = "https://v3b.fal.media/files/b/0a8686ae/sGIaYWOna5Zabtl5PBjDt_preview.png";
const MOCK_GLB = "https://v3b.fal.media/files/b/0a8686ae/MQN_KtP32PbqtPr_VLcyp_model.glb";

const SYSTEM_PROMPT = `You help people turn an idea for a single object into a 3D model.
Reply with JSON only, no prose, no code fences:
{
  "title": "2-5 word name for the object",
  "understood": "one short, plain sentence saying back what they want",
  "questions": [
    { "id": "kebab-id", "question": "short, friendly question", "options": [ { "label": "1-4 plain words", "detail": "a phrase to add to an image prompt" } ] }
  ],
  "twists": ["3 fun variations of their idea, each under 12 plain words"]
}
Rules:
- 2 or 3 questions about what matters for THIS object: style (realistic, cartoon, low-poly...), material or colour, one key detail.
- 3 or 4 options each; best option first.
- One object only: no scenes, no people, no text on it.
- Everyday English a 12-year-old understands.`;

const ideasSchema = z.object({
  title: z.string().min(1).max(80),
  understood: z.string().min(1).max(300),
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        question: z.string().min(1).max(160),
        options: z.array(z.object({ label: z.string().min(1).max(40), detail: z.string().max(300) })).min(2).max(5),
      }),
    )
    .min(1)
    .max(4),
  twists: z.array(z.string().max(160)).max(5).default([]),
});

/** Turn a typed idea into questions and twists. */
export async function ideasFor(idea: string): Promise<Object3dIdeas> {
  const text = cleanIdea(idea);
  if (isMock()) return mockIdeas(text);
  const res = await fal().subscribe("openrouter/router", {
    input: { model: TEXT_MODEL, system_prompt: SYSTEM_PROMPT, prompt: `Idea: ${text}`, temperature: 0.5, max_tokens: 900 },
  });
  const raw = String((res.data as { output?: unknown }).output ?? "");
  const parsed = ideasSchema.safeParse(parseJson(raw));
  if (!parsed.success) {
    console.error("[object3d] unparseable ideas", raw.slice(0, 400));
    return mockIdeas(text);
  }
  return parsed.data;
}

/** Draw a clean concept image that 3D reconstruction works well from. */
export async function conceptFor(idea: string, details: string[]): Promise<Object3dConcept> {
  const text = cleanIdea(idea);
  const extra = details.map((d) => d.trim()).filter(Boolean).slice(0, 6).join(", ");
  const prompt = [
    `A single ${text}${extra ? `, ${extra}` : ""}.`,
    "Product render of one object only: the whole object centred and fully visible, three-quarter view,",
    "plain light grey seamless background, soft even studio light, sharp focus, no text, no people, no other objects.",
  ].join(" ");
  if (isMock()) {
    await new Promise((r) => setTimeout(r, 1500));
    return { imageUrl: MOCK_IMAGE, prompt };
  }
  const res = await fal().subscribe(IMAGE_ENDPOINT, {
    input: { prompt, num_images: 1, aspect_ratio: "1:1", output_format: "png" },
  });
  const url = (res.data as { images?: Array<{ url: string }> }).images?.[0]?.url;
  if (!url) throw new Error("The picture came back empty. Try again.");
  return { imageUrl: url, prompt };
}

/** Queue the 3D build. Returns the request id to poll. */
export async function start3d(imageUrl: string, lowPoly: boolean): Promise<{ requestId: string }> {
  if (typeof imageUrl !== "string" || !/^https:\/\//.test(imageUrl)) throw new HttpError(400, "Make the picture first.");
  if (isMock()) return { requestId: `mock-${Date.now()}` };
  const { request_id } = await fal().queue.submit(MODEL3D_ENDPOINT, {
    input: {
      input_image_url: imageUrl,
      generate_type: lowPoly ? "LowPoly" : "Normal",
      enable_pbr: !lowPoly,
      // Light enough to spin smoothly in a browser.
      face_count: 120000,
    },
  });
  return { requestId: request_id };
}

export async function status3d(requestId: string): Promise<Object3dStatus> {
  if (!/^[\w-]{6,80}$/.test(requestId)) throw new HttpError(400, "Unknown 3D job.");
  if (requestId.startsWith("mock-")) {
    const age = Date.now() - Number(requestId.slice(5));
    if (age < 3000) return { state: "waiting", position: 2 };
    if (age < 9000) return { state: "working" };
    return { state: "done", glbUrl: MOCK_GLB };
  }
  const s = await fal().queue.status(MODEL3D_ENDPOINT, { requestId });
  if (s.status === "IN_QUEUE") return { state: "waiting", position: s.queue_position };
  if (s.status === "IN_PROGRESS") return { state: "working" };
  try {
    const r = await fal().queue.result(MODEL3D_ENDPOINT, { requestId });
    const url = (r.data as { model_glb?: { url?: string } }).model_glb?.url;
    return url ? { state: "done", glbUrl: url } : { state: "failed", message: "The 3D model came back empty. Try again." };
  } catch {
    return { state: "failed", message: "Building the 3D model failed. Try again, or try a simpler object." };
  }
}

function cleanIdea(idea: unknown) {
  const text = typeof idea === "string" ? idea.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  if (text.length < 3) throw new HttpError(400, "Tell us what object you want.");
  return text;
}

function parseJson(raw: string): unknown {
  const a = raw.indexOf("{");
  const b = raw.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    return JSON.parse(raw.slice(a, b + 1));
  } catch {
    return null;
  }
}

function mockIdeas(idea: string): Object3dIdeas {
  return {
    title: idea.split(" ").slice(0, 4).join(" "),
    understood: `You want a 3D model of ${idea}.`,
    questions: [
      {
        id: "style",
        question: "What style should it have?",
        options: [
          { label: "Realistic", detail: "photorealistic materials and fine detail" },
          { label: "Cartoon", detail: "cute stylised cartoon proportions, smooth shapes" },
          { label: "Low-poly", detail: "low-poly faceted geometry, flat colours" },
        ],
      },
      {
        id: "colour",
        question: "Which colours?",
        options: [
          { label: "Natural colours", detail: "true-to-life colours" },
          { label: "Pastel", detail: "soft pastel colours" },
          { label: "Black and gold", detail: "matte black with gold accents" },
        ],
      },
    ],
    twists: [`A tiny glass version of ${idea}`, `${idea} made of wood`, `A futuristic ${idea}`],
  };
}
