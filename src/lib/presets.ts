/**
 * Creative presets shared by the composer (UI) and the agent route (server).
 * The server only accepts ids from these lists, and turns them into a short
 * plain-language brief for the agent: no model ids or raw parameters.
 */

export type Intent = "auto" | "image" | "video" | "audio" | "3d";

export const INTENTS: Array<{ id: Intent; label: string; hint: string }> = [
  { id: "auto", label: "Auto", hint: "Let the agent decide" },
  { id: "image", label: "Image", hint: "Stills, posters, product shots" },
  { id: "video", label: "Video", hint: "Clips, ads, animated scenes" },
  { id: "audio", label: "Audio", hint: "Music, voice-over, sound effects" },
  { id: "3d", label: "3D", hint: "A 3D model from an image" },
];

/** fal Agent generation tasks (AgentGenerationTask in the SDK). */
export const TASKS = [
  { id: "text-to-image", label: "Image", group: "Image" },
  { id: "text-to-video", label: "Text → video", group: "Video" },
  { id: "image-to-video", label: "Image → video", group: "Video" },
  { id: "music", label: "Music", group: "Audio" },
  { id: "text-to-speech", label: "Voice-over", group: "Audio" },
  { id: "sound-effects", label: "Sound effects", group: "Audio" },
  { id: "image-to-3d", label: "Image → 3D", group: "3D" },
] as const;
export type Task = (typeof TASKS)[number]["id"];
export const TASK_GROUPS = ["Image", "Video", "Audio", "3D"] as const;

export const ASPECT_RATIOS = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"] as const;
export const RESOLUTIONS = ["720p", "1080p", "2K", "4K"] as const;
export const DURATIONS = [4, 5, 6, 8, 10] as const;

export interface GenerationPrefs {
  aspect_ratio?: (typeof ASPECT_RATIOS)[number];
  resolution?: (typeof RESOLUTIONS)[number];
  duration?: number;
  generate_audio?: boolean;
}

export interface StylePreset {
  id: string;
  label: string;
  brief: string;
  /** Two colours used for the swatch in the style menu. */
  swatch: [string, string];
}

export const STYLES: StylePreset[] = [
  { id: "cinematic", label: "Cinematic", brief: "cinematic, anamorphic framing, dramatic lighting, film grade", swatch: ["#1e3a8a", "#f59e0b"] },
  { id: "studio", label: "Studio product", brief: "clean studio product photography, soft shadows, premium commercial look", swatch: ["#e5e7eb", "#9ca3af"] },
  { id: "editorial", label: "Editorial", brief: "fashion editorial, natural light, magazine composition", swatch: ["#be185d", "#fde68a"] },
  { id: "anime", label: "Anime", brief: "high-quality anime illustration, expressive linework, vivid palette", swatch: ["#6366f1", "#f472b6"] },
  { id: "watercolor", label: "Watercolor", brief: "soft watercolor painting, paper texture, gentle bleeding edges", swatch: ["#38bdf8", "#a7f3d0"] },
  { id: "3d", label: "3D render", brief: "polished 3D render, soft global illumination, playful materials", swatch: ["#8b5cf6", "#22d3ee"] },
  { id: "film", label: "35mm film", brief: "35mm analog film photo, natural grain, warm highlights", swatch: ["#92400e", "#fcd34d"] },
  { id: "minimal", label: "Minimal", brief: "minimal composition, generous negative space, muted palette", swatch: ["#f5f5f4", "#57534e"] },
];

export const QUALITIES = [
  { id: "draft", label: "Draft", brief: "Prioritise speed; a quick draft is fine." },
  { id: "standard", label: "Standard", brief: "" },
  { id: "high", label: "High", brief: "Prioritise quality over speed." },
] as const;
export type Quality = (typeof QUALITIES)[number]["id"];

export interface ComposeOptions {
  intent: Intent;
  styleId: string | null;
  quality: Quality;
  /** Preferred fal endpoint per task; absent = let the agent choose. */
  models: Partial<Record<Task, string>>;
  prefs: GenerationPrefs;
  /** Ask the agent for an editable plan before it generates anything. */
  reviewPlan?: boolean;
}

export const DEFAULT_OPTIONS: ComposeOptions = {
  intent: "auto",
  styleId: null,
  quality: "standard",
  models: {},
  prefs: {},
};

/** Build the short brief appended to the user's prompt (server side). */
export function briefFor(o: Partial<ComposeOptions> | undefined): string {
  if (!o) return "";
  const lines: string[] = [];
  if (o.intent === "image") lines.push("Deliver image output.");
  if (o.intent === "video") lines.push("Deliver a video.");
  if (o.intent === "audio") lines.push("Deliver audio (music, voice-over or sound effects as fits the request).");
  if (o.intent === "3d") lines.push("Deliver a 3D model (GLB) of the subject.");
  const style = STYLES.find((s) => s.id === o.styleId);
  if (style) lines.push(`Style direction: ${style.brief}.`);
  const q = QUALITIES.find((x) => x.id === o.quality);
  if (q?.brief) lines.push(q.brief);
  return lines.join(" ");
}

const ENDPOINT_RE = /^[\w.-]+(\/[\w.-]+){1,5}$/;

export function sanitizeOptions(input: unknown): ComposeOptions {
  const o = (input ?? {}) as Partial<ComposeOptions>;
  const models: ComposeOptions["models"] = {};
  if (o.models && typeof o.models === "object") {
    for (const t of TASKS) {
      const v = (o.models as Record<string, unknown>)[t.id];
      if (typeof v === "string" && v.length <= 200 && ENDPOINT_RE.test(v)) models[t.id] = v;
    }
  }
  const p = (o.prefs ?? {}) as Record<string, unknown>;
  const prefs: GenerationPrefs = {};
  if (ASPECT_RATIOS.includes(p.aspect_ratio as never)) prefs.aspect_ratio = p.aspect_ratio as GenerationPrefs["aspect_ratio"];
  if (RESOLUTIONS.includes(p.resolution as never)) prefs.resolution = p.resolution as GenerationPrefs["resolution"];
  if (typeof p.duration === "number" && DURATIONS.includes(p.duration as never)) prefs.duration = p.duration;
  if (typeof p.generate_audio === "boolean") prefs.generate_audio = p.generate_audio;
  return {
    intent: INTENTS.some((i) => i.id === o.intent) ? o.intent! : "auto",
    styleId: STYLES.some((s) => s.id === o.styleId) ? o.styleId! : null,
    quality: QUALITIES.some((q) => q.id === o.quality) ? o.quality! : "standard",
    models,
    prefs,
    reviewPlan: o.reviewPlan === true,
  };
}

/**
 * Map the user's model + preference picks onto the SDK's per-response
 * `fal.generation_settings_overrides` (preferredModels + preferences).
 */
export function toOverrides(o: ComposeOptions) {
  const preferredModels = Object.keys(o.models).length ? o.models : undefined;
  const preferences = Object.keys(o.prefs).length ? o.prefs : undefined;
  if (!preferredModels && !preferences && !o.reviewPlan) return undefined;
  return {
    ...(preferredModels ? { preferredModels } : {}),
    ...(preferences ? { preferences } : {}),
    // Pause for review: the agent proposes a plan and waits for approval.
    ...(o.reviewPlan ? { reviewBeforeGenerating: true } : {}),
  };
}

/** Count of non-default model/pref choices (for the toolbar badge). */
export function customCount(o: ComposeOptions) {
  return Object.keys(o.models).length + Object.keys(o.prefs).length;
}
