import { describe, expect, it } from "vitest";
import { money } from "@/lib/money";
import { validateSkill } from "@/lib/skills";
import { isStoredUrl } from "@/lib/storage";
import { statusFromSnapshot, type AgentSnapshot } from "@/lib/types";

describe("money", () => {
  it("formats small and normal amounts", () => {
    expect(money(0)).toBe("$0.00");
    expect(money(0.05)).toBe("$0.050");
    expect(money(1.234)).toBe("$1.23");
    expect(money(0.0004)).toBe("<$0.001");
  });
});

describe("validateSkill", () => {
  it("requires a name and prompt and sanitises options", () => {
    expect(validateSkill({ prompt: "x" })).toEqual({ ok: false, error: "Give the skill a name." });
    const v = validateSkill({ name: " Hero ", prompt: " Make it ", options: { intent: "image", models: { bad: "x" } } });
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.value.name).toBe("Hero");
      expect(v.value.options).toMatchObject({ intent: "image", models: {} });
    }
  });
});

describe("isStoredUrl", () => {
  it("recognises permanent copies in the creations bucket", () => {
    expect(isStoredUrl("https://x.supabase.co/storage/v1/object/public/creations/u/a.png")).toBe(true);
    expect(isStoredUrl("https://v3.fal.media/files/a.png")).toBe(false);
  });
});

describe("statusFromSnapshot", () => {
  const base = { status: "in_progress", phase: "running" } as AgentSnapshot;
  it("treats waiting_for_input and pending_submission as waiting", () => {
    expect(statusFromSnapshot({ ...base, phase: "waiting_for_input" })).toBe("waiting_for_input");
    expect(
      statusFromSnapshot({
        ...base,
        pending_submission: { input_request_id: "r", action: "retry_input", error: { code: "x", message: "y" } },
      }),
    ).toBe("waiting_for_input");
    expect(statusFromSnapshot({ ...base, status: "completed", phase: "finished" })).toBe("completed");
    expect(statusFromSnapshot(base)).toBe("running");
  });
});
