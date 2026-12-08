import { agent } from "@/lib/fal";
import { HttpError, jsonError } from "@/lib/guest";
import { requireOwner } from "@/lib/auth";
import { TASKS, type Task } from "@/lib/presets";
import { TEXT_TO_IMAGE_MODELS } from "@/lib/image-models";

/** fal catalog categories to search for each Agent generation task. */
const CATEGORIES: Record<Task, string[]> = {
  "text-to-image": ["text-to-image"],
  "text-to-video": ["text-to-video"],
  "image-to-video": ["image-to-video"],
  music: ["text-to-audio", "music"],
  "text-to-speech": ["text-to-speech"],
  "sound-effects": ["text-to-audio", "sound-effects"],
  "image-to-3d": ["image-to-3d"],
};

export interface ModelOption {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
}

const cache = new Map<Task, { at: number; models: ModelOption[] }>();
const TTL = 10 * 60 * 1000;

/**
 * GET /api/models?task=text-to-image
 * Lists fal models the agent can use for a task (agent.models.list), so the
 * user can pin one. Cached in memory for 10 minutes. Images use the fixed
 * TEXT_TO_IMAGE_MODELS list instead.
 */
export async function GET(req: Request) {
  try {
    await requireOwner();
    const task = new URL(req.url).searchParams.get("task") as Task | null;
    if (!task || !TASKS.some((t) => t.id === task)) {
      throw new HttpError(400, "Unknown task.");
    }
    // Images: only the models we know work, not fal's whole catalog.
    if (task === "text-to-image") {
      const models: ModelOption[] = TEXT_TO_IMAGE_MODELS.map((m) => ({
        id: m.id,
        title: m.label,
        description: m.note,
        thumbnailUrl: null,
      }));
      return Response.json({ models });
    }

    const hit = cache.get(task);
    if (hit && Date.now() - hit.at < TTL) return Response.json({ models: hit.models });

    const page = await agent().models.list({ categories: CATEGORIES[task], limit: 40 });
    const models: ModelOption[] = page.items
      .map((m) => ({
        // The endpoint id (e.g. "fal-ai/flux/dev") is what preferredModels takes.
        id: m.modelId?.includes("/") ? m.modelId : m.id,
        title: m.title,
        description: m.shortDescription,
        thumbnailUrl: m.thumbnailUrl,
      }))
      .filter((m) => m.id.includes("/"));
    cache.set(task, { at: Date.now(), models });
    return Response.json({ models });
  } catch (err) {
    return jsonError(err);
  }
}
