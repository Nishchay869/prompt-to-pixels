import { describe, expect, it } from "vitest";
import { briefFor, customCount, DEFAULT_OPTIONS, sanitizeOptions, toOverrides } from "@/lib/presets";

describe("sanitizeOptions", () => {
  it("falls back to safe defaults for junk input", () => {
    expect(sanitizeOptions(undefined)).toEqual({ ...DEFAULT_OPTIONS, reviewPlan: false });
    expect(sanitizeOptions({ intent: "hack", styleId: "nope", quality: "ultra" })).toMatchObject({
      intent: "auto",
      styleId: null,
      quality: "standard",
    });
  });

  it("keeps only known tasks and well-formed endpoint ids", () => {
    const o = sanitizeOptions({
      models: {
        "text-to-image": "fal-ai/flux/dev",
        "text-to-video": "not a model id",
        "made-up-task": "fal-ai/x",
      },
    });
    expect(o.models).toEqual({ "text-to-image": "fal-ai/flux/dev" });
  });

  it("validates generation preferences against the SDK's allowed values", () => {
    const o = sanitizeOptions({ prefs: { aspect_ratio: "16:9", resolution: "8K", duration: 5, generate_audio: "yes" } });
    expect(o.prefs).toEqual({ aspect_ratio: "16:9", duration: 5 });
  });
});

describe("toOverrides", () => {
  it("returns undefined when nothing is customised", () => {
    expect(toOverrides(sanitizeOptions({}))).toBeUndefined();
  });

  it("maps models, preferences and plan review onto the SDK shape", () => {
    const o = sanitizeOptions({
      models: { "text-to-image": "fal-ai/flux/schnell" },
      prefs: { aspect_ratio: "9:16" },
      reviewPlan: true,
    });
    expect(toOverrides(o)).toEqual({
      preferredModels: { "text-to-image": "fal-ai/flux/schnell" },
      preferences: { aspect_ratio: "9:16" },
      reviewBeforeGenerating: true,
    });
    expect(customCount(o)).toBe(2);
  });
});

describe("briefFor", () => {
  it("turns options into a plain-language brief without model ids", () => {
    const brief = briefFor(sanitizeOptions({ intent: "video", styleId: "cinematic", quality: "high" }));
    expect(brief).toContain("Deliver a video.");
    expect(brief).toContain("cinematic");
    expect(brief).toContain("Prioritise quality");
    expect(brief).not.toMatch(/fal-ai\//);
  });
});
