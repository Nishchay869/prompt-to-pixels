import "server-only";

import { z } from "zod";
import { fal, isMock } from "./fal";
import { HttpError } from "./guest";
import { upscaleFactor, type EnhanceAnalysis, type EnhanceEvent, type EnhanceRequest } from "./enhance-types";

/**
 * Photo enhancement: a vision model looks at the photo and proposes targeted
 * questions; the chosen fixes are applied with an image editor, then the
 * result is upscaled for real pixel detail.
 */
const VISION_MODEL = "google/gemini-3.8-flash";
const EDIT_ENDPOINT = "fal-ai/nano-banana/edit";
const UPSCALE_ENDPOINT = "fal-ai/seedvr/upscale/image";

const SYSTEM_PROMPT = `You are a senior photo retoucher for fashion and e-commerce brands.
You look at one photo and decide what would make it better for selling the product in it.
Reply with JSON only, no prose and no code fences, matching exactly:
{
  "subject": "2-5 words naming what the photo shows",
  "summary": "one plain sentence on what you see and its current quality",
  "issues": ["up to 4 short, specific problems you can actually see"],
  "questions": [
    {
      "id": "short-kebab-id",
      "question": "a short question to the owner of the photo",
      "why": "one short clause pointing at what in THIS photo prompted the question",
      "options": [
        { "label": "2-4 words", "instruction": "an imperative instruction for an image editor; empty string means leave unchanged" }
      ]
    }
  ]
}
Rules:
- Ask 2 to 4 questions, most impactful first, each about something visible in this photo (background, lighting, colour, retouching, cropping, wrinkles, shadows, distractions).
- Each question has 2 to 4 options. Put your recommended option first. Include exactly one "Leave as is" option with an empty instruction.
- Never ask about resolution, sharpness or upscaling; that is handled separately.
- Instructions must keep the product, garment, logos, colours and the person's identity unchanged.`;

const analysisSchema = z.object({
  subject: z.string().min(1).max(80),
  summary: z.string().min(1).max(400),
  issues: z.array(z.string().max(160)).max(6).default([]),
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        question: z.string().min(1).max(200),
        why: z.string().max(200).default(""),
        options: z
          .array(z.object({ label: z.string().min(1).max(40), instruction: z.string().max(400) }))
          .min(2)
          .max(4),
      }),
    )
    .min(1)
    .max(4),
});

/** Ask the vision model what this photo needs. */
export async function analyzePhoto(imageUrl: string): Promise<EnhanceAnalysis> {
  assertImageUrl(imageUrl);
  if (isMock()) return MOCK_ANALYSIS;

  const result = await fal().subscribe("openrouter/router/vision", {
    input: {
      model: VISION_MODEL,
      image_urls: [imageUrl],
      system_prompt: SYSTEM_PROMPT,
      prompt: "Analyse this photo and reply with the JSON.",
      temperature: 0.2,
      max_tokens: 1200,
    },
  });
  const raw = String((result.data as { output?: unknown }).output ?? "");
  const parsed = analysisSchema.safeParse(parseJson(raw));
  if (!parsed.success) {
    console.error("[enhance] unparseable analysis", raw.slice(0, 500));
    return FALLBACK_ANALYSIS;
  }
  // Guarantee every question can be skipped.
  return {
    ...parsed.data,
    questions: parsed.data.questions.map((q) =>
      q.options.some((o) => !o.instruction.trim())
        ? q
        : { ...q, options: [...q.options.slice(0, 3), { label: "Leave as is", instruction: "" }] },
    ),
  };
}

/** Apply the chosen fixes, then upscale. Emits progress events as it goes. */
export async function runEnhance(req: EnhanceRequest, emit: (e: EnhanceEvent) => void) {
  assertImageUrl(req.imageUrl);
  const instructions = req.instructions.map((s) => s.trim()).filter(Boolean).slice(0, 8);
  const extra = req.extra.trim().slice(0, 600);
  const wantsEdit = instructions.length > 0 || extra.length > 0;
  const factor = upscaleFactor(req.width, req.height, req.upscale);

  if (!wantsEdit && !factor) throw new HttpError(400, "Choose at least one change or an upscale.");

  let url = req.imageUrl;
  let width = req.width;
  let height = req.height;
  const steps: string[] = [];

  if (wantsEdit) {
    emit({ type: "stage", stage: "edit", label: "Retouching" });
    if (isMock()) {
      await sleep(2500);
    } else {
      const prompt = req.mode === "template"
        ? [instructions.join("\n"), extra ? `Also: ${extra}` : ""].filter(Boolean).join("\n\n")
        : [
        "Retouch this photo. Keep the product, garment, fabric texture, colours, logos, composition and the person's identity exactly the same.",
        instructions.length ? `Make these changes:\n${instructions.map((s, i) => `${i + 1}. ${s}`).join("\n")}` : "",
        extra ? `Also: ${extra}` : "",
        "The result must look like a real, professionally retouched photograph.",
      ]
        .filter(Boolean)
        .join("\n\n");
      const res = await fal().subscribe(EDIT_ENDPOINT, {
        input: { prompt, image_urls: [url], num_images: 1, output_format: "png", aspect_ratio: "auto" },
      });
      const img = (res.data as { images?: Array<{ url: string; width?: number; height?: number }> }).images?.[0];
      if (!img?.url) throw new Error("The editor returned no image.");
      url = img.url;
      width = img.width ?? width;
      height = img.height ?? height;
    }
    steps.push("retouched");
  }

  // Recompute against the edited size: the editor can change dimensions.
  const finalFactor = upscaleFactor(width, height, req.upscale);
  if (finalFactor) {
    emit({ type: "stage", stage: "upscale", label: `Upscaling ${finalFactor}×` });
    if (isMock()) {
      await sleep(2500);
    } else {
      const res = await fal().subscribe(UPSCALE_ENDPOINT, {
        input: { image_url: url, upscale_mode: "factor", upscale_factor: finalFactor, output_format: "png" },
      });
      const img = (res.data as { image?: { url: string; width?: number; height?: number } }).image;
      if (!img?.url) throw new Error("The upscaler returned no image.");
      url = img.url;
    }
    width = Math.round(width * finalFactor);
    height = Math.round(height * finalFactor);
    steps.push(`upscaled ${finalFactor}×`);
  }

  emit({ type: "done", result: { url, width, height, steps } });
}

function assertImageUrl(url: unknown): asserts url is string {
  if (typeof url !== "string" || !/^https:\/\//.test(url) || url.length > 2000) {
    throw new HttpError(400, "Upload a photo first.");
  }
}

/** Models sometimes wrap JSON in fences or add a sentence; take the object. */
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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const FALLBACK_ANALYSIS: EnhanceAnalysis = {
  subject: "Your photo",
  summary: "I couldn't read this photo in detail, so here are the fixes that help most product photos.",
  issues: [],
  questions: [
    {
      id: "background",
      question: "What should happen to the background?",
      why: "A clean background keeps attention on the product.",
      options: [
        { label: "Clean studio white", instruction: "Replace the background with a seamless, evenly lit white studio backdrop with a soft natural shadow." },
        { label: "Warm neutral", instruction: "Replace the background with a warm, softly lit neutral beige studio backdrop." },
        { label: "Leave as is", instruction: "" },
      ],
    },
    {
      id: "light",
      question: "How should the lighting feel?",
      why: "Even light shows texture and true colour.",
      options: [
        { label: "Soft and even", instruction: "Even out the lighting with soft, diffused studio light; lift shadows gently and keep true colours." },
        { label: "Brighter", instruction: "Brighten the exposure slightly and correct the white balance to neutral." },
        { label: "Leave as is", instruction: "" },
      ],
    },
  ],
};

const MOCK_ANALYSIS: EnhanceAnalysis = {
  subject: "Knitwear outfit",
  summary: "A full-length outfit shot; the garment is clear but the light is flat and the background is busy.",
  issues: ["Busy background pulls focus", "Flat, slightly cool light", "Small creases across the trousers"],
  questions: [
    {
      id: "background",
      question: "The background is busy. What should it become?",
      why: "Buildings and plants compete with the outfit.",
      options: [
        { label: "Seamless studio", instruction: "Replace the background with a seamless warm-grey studio backdrop and a soft floor shadow." },
        { label: "Blur it", instruction: "Keep the location but add a natural shallow depth-of-field blur to the background." },
        { label: "Leave as is", instruction: "" },
      ],
    },
    {
      id: "light",
      question: "Should I warm up the light?",
      why: "Skin and knit look slightly cool and flat.",
      options: [
        { label: "Golden hour", instruction: "Relight with warm, low golden-hour sunlight from the left with soft shadows." },
        { label: "Neutral studio", instruction: "Relight with neutral, soft studio light and correct white balance." },
        { label: "Leave as is", instruction: "" },
      ],
    },
    {
      id: "creases",
      question: "Remove the creases on the trousers?",
      why: "Visible folds across both legs.",
      options: [
        { label: "Steam them out", instruction: "Remove the creases from the trousers while keeping the fabric texture." },
        { label: "Leave as is", instruction: "" },
      ],
    },
  ],
};
