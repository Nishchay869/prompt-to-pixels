import "server-only";

import type {
  AgentAnswer,
  AgentClient,
  AgentRequest,
  AgentResponseView,
  AgentStreamOptions,
} from "@fal-ai/client";

/**
 * Local test double for the fal Agent SDK, enabled only with FAL_MOCK=1.
 * It lets you exercise the full UI loop (streaming snapshots, progress,
 * clarifying questions, artifacts, resume, cancel) without a key or credits.
 * Responses advance on wall-clock time, so re-attaching mid-run works like
 * the real service.
 */

type MockKind = "image" | "audio" | "3d";

interface MockRun {
  kind: MockKind;
  id: string;
  conversation: string;
  prompt: string;
  asks: boolean;
  createdAt: number;
  answeredAt: number | null;
  answerText: string | null;
  cancelledAt: number | null;
}

const g = globalThis as unknown as { __falMock?: Map<string, MockRun> };
const runs = (g.__falMock ??= new Map());

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A short generated chime as a WAV data URL, so mock audio needs no network. */
function wavArtifact() {
  const rate = 8000, secs = 1.5, n = Math.floor(rate * secs);
  const buf = Buffer.alloc(44 + n);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34);
  buf.write("data", 36); buf.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) {
    const t = i / rate, env = Math.exp(-2.5 * t);
    const v = Math.sin(2 * Math.PI * 523.25 * t) * 0.6 + Math.sin(2 * Math.PI * 783.99 * t) * 0.3;
    buf[44 + i] = Math.round(128 + 110 * env * v);
  }
  return `data:audio/wav;base64,${buf.toString("base64")}`;
}

/** Public sample model from the <model-viewer> project. */
const SAMPLE_GLB = "https://modelviewer.dev/shared-assets/models/Astronaut.glb";

function mockFile(kind: MockKind, prompt: string, i: number) {
  if (kind === "audio") return { media_type: "audio", file: { role: "primary", url: wavArtifact(), mime_type: "audio/wav" } };
  if (kind === "3d") return { media_type: "3d", file: { role: "primary", url: SAMPLE_GLB, mime_type: "model/gltf-binary" } };
  return {
    media_type: "image",
    file: { role: "primary", url: svgArtifact(prompt, (prompt.length * 37 + i * 140) % 360), mime_type: "image/svg+xml" },
  };
}

function svgArtifact(prompt: string, hue: number) {
  const label = prompt.replace(/[<>&"]/g, "").slice(0, 40);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,55%)"/><stop offset="1" stop-color="hsl(${(hue + 80) % 360},70%,30%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="50%" fill="white" font-family="sans-serif" font-size="40" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function view(run: MockRun): AgentResponseView {
  const now = Date.now();
  const output: unknown[] = [];
  const activities: unknown[] = [];
  const artifacts: unknown[] = [];
  let status = "in_progress";
  let phase = "running";
  const pending: unknown[] = [];

  const t0 = run.createdAt;
  activities.push({
    id: `${run.id}-a1`,
    turn_id: "t1",
    label: "Understanding your request",
    status: now - t0 > 1200 ? "completed" : "running",
    started_at: t0,
    kind: "reasoning",
    content: `The user wants: ${run.prompt}`,
    ...(now - t0 > 1200 ? { ended_at: t0 + 1200, duration_ms: 1200 } : {}),
  });

  let start = t0 + 1200;
  if (run.asks) {
    const q = {
      id: `${run.id}-q`,
      type: "fal.input_request",
      kind: "clarification",
      status: run.answeredAt ? "answered" : "pending",
      prompt: "A quick question before I start:",
      questions: [
        {
          id: "format",
          text: "Which format is this for?",
          multiple: false,
          allow_text: true,
          options: [
            { id: "square", label: "Square 1:1", description: "Feed posts" },
            { id: "portrait", label: "Portrait 9:16", description: "Reels & Stories" },
            { id: "landscape", label: "Landscape 16:9", description: "YouTube & web" },
          ],
        },
      ],
    };
    if (now - t0 > 1200) output.push(q);
    if (!run.answeredAt) {
      if (now - t0 > 1200) {
        phase = "waiting_for_input";
        pending.push(q);
      }
    } else {
      start = run.answeredAt;
    }
  }

  const ready = !run.asks || run.answeredAt;
  if (ready && now > start) {
    output.push({
      id: `${run.id}-m1`,
      type: "message",
      role: "assistant",
      status: "completed",
      content: [
        {
          type: "output_text",
          text: `On it: I'll create ${run.kind === "image" ? "**2 variations**" : run.kind === "audio" ? "**a short audio track**" : "**a 3D model**"}${run.answerText ? ` in *${run.answerText}*` : ""} with soft, editorial lighting.`,
          annotations: [],
        },
      ],
    });
    const elapsed = now - start;
    const total = 4;
    const done = Math.min(total, Math.floor(elapsed / 900));
    const opDone = done >= total;
    const count = run.kind === "image" ? 2 : 1;
    const artIds = opDone ? Array.from({ length: count }, (_, i) => `${run.id}-art${i + 1}`) : [];
    activities.push({
      id: `${run.id}-a2`,
      turn_id: "t2",
      label: run.kind === "audio" ? "Composing audio" : run.kind === "3d" ? "Building 3D model" : "Generating images",
      status: opDone ? "completed" : "running",
      started_at: start,
      kind: "tool",
      node: "generate",
      ...(opDone ? { ended_at: start + 3600, duration_ms: 3600 } : {}),
    });
    output.push({
      id: `${run.id}-op`,
      type: "fal.operation",
      kind: run.kind === "audio" ? "audio_generation" : run.kind === "3d" ? "3d_generation" : "image_generation",
      name: run.kind === "audio" ? "fal-ai/mock-music" : run.kind === "3d" ? "fal-ai/mock-3d" : "fal-ai/flux/dev",
      status: opDone ? "completed" : "in_progress",
      artifact_ids: artIds,
      error: null,
      progress: { completed: done, total },
    });
    if (opDone) {
      artIds.forEach((id, i) => {
        const f = mockFile(run.kind, run.prompt, i);
        const a = {
          id,
          type: "fal.artifact",
          kind: "media",
          media_type: f.media_type,
          revision: 1,
          produced_by: `${run.id}-op`,
          files: [f.file],
        };
        artifacts.push(a);
        output.push(a);
      });
      output.push({
        id: `${run.id}-m2`,
        type: "message",
        role: "assistant",
        status: "completed",
        content: [{ type: "output_text", text: "Here you go. Want me to animate one of these or try a different mood?", annotations: [] }],
      });
      status = "completed";
      phase = "finished";
    }
  }

  if (run.cancelledAt && status !== "completed") {
    status = "cancelled";
    phase = "finished";
    pending.length = 0;
  }

  const seq = Math.floor((now - t0) / 300);
  const text = output
    .filter((o): o is { type: "message"; content: { text: string }[] } => (o as { type: string }).type === "message")
    .map((o) => o.content.map((c) => c.text).join(""))
    .join("\n");

  return {
    id: run.id,
    status,
    output,
    error: null,
    usage: {
      cost:
        status === "completed"
          ? { currency: "USD", settled: run.kind === "image" ? 0.05 : run.kind === "audio" ? 0.02 : 0.12 }
          : { currency: "USD", estimated: run.kind === "image" ? 0.05 : run.kind === "audio" ? 0.02 : 0.12 },
    },
    fal: {
      conversation_id: run.conversation,
      phase,
      sequence_number: seq,
      pending_input_ids: pending.map((p) => (p as { id: string }).id),
      final_artifact_ids: artifacts.map((a) => (a as { id: string }).id),
      activities,
    },
    output_text: text,
    artifacts,
    final_artifacts: artifacts,
    pending_inputs: pending,
  } as unknown as AgentResponseView;
}

function stopped(v: AgentResponseView) {
  return (
    ["completed", "failed", "cancelled", "incomplete"].includes(v.status) ||
    v.fal.phase === "waiting_for_input"
  );
}

async function* observe(id: string): AsyncIterable<AgentResponseView> {
  for (;;) {
    const run = runs.get(id);
    if (!run) throw new Error("Mock response not found");
    const v = view(run);
    yield v;
    if (stopped(v)) return;
    await sleep(400);
  }
}

function promptOf(req: AgentRequest) {
  if (typeof req.input === "string") return req.input;
  return req.input[0].content
    .map((c) => (c.type === "input_text" ? c.text : ""))
    .join(" ")
    .trim();
}

const idemp = new Map<string, string>(); // idempotencyKey → response id

function startRun(req: AgentRequest, idempotencyKey?: string): MockRun {
  const existing = idempotencyKey && idemp.get(idempotencyKey);
  if (existing && runs.has(existing)) return runs.get(existing)!;
  const id = `resp_mock_${crypto.randomUUID().slice(0, 8)}`;
  const prompt = promptOf(req);
  const run: MockRun = {
    kind: /Deliver a 3D model/.test(prompt) ? "3d" : /Deliver audio/.test(prompt) ? "audio" : "image",
    id,
    conversation: req.conversation ?? `conv_mock_${crypto.randomUUID().slice(0, 8)}`,
    prompt,
    // Ask a clarifying question on the first turn when format is ambiguous.
    asks: !req.conversation && !/\b(1:1|9:16|16:9|4:5|square|portrait|landscape)\b/i.test(prompt),
    createdAt: Date.now(),
    answeredAt: null,
    answerText: null,
    cancelledAt: null,
  };
  runs.set(id, run);
  if (idempotencyKey) idemp.set(idempotencyKey, id);
  return run;
}

export function createMockAgent(): AgentClient {
  const client = {
    stream(req: AgentRequest, opts?: AgentStreamOptions) {
      const run = startRun(req, opts?.idempotencyKey);
      return (async function* () {
        await sleep(300);
        opts?.onAccepted?.(view(run));
        yield* observe(run.id);
      })();
    },
    conversations: {
      async generationSummary(id: string) {
        const zero = { image: 0, video: 0, audio: 0, model3d: 0 };
        const counts = { ...zero };
        const costs = { ...zero };
        for (const r of runs.values()) {
          if (r.conversation !== id) continue;
          const v = view(r);
          if (v.status !== "completed") continue;
          const key: keyof typeof zero = r.kind === "3d" ? "model3d" : r.kind;
          const n = r.kind === "image" ? 2 : 1;
          counts[key] += n;
          costs[key] += Math.round(((v.usage?.cost?.settled ?? 0) * 1e9));
        }
        const total = Object.values(costs).reduce((a, b) => a + b, 0);
        return {
          counts, costsNanoUsd: costs, models: [],
          totalCount: Object.values(counts).reduce((a, b) => a + b, 0),
          totalCostNanoUsd: total, pricedRequestCount: 0, unpricedRequestCount: 0,
        };
      },
    },
    models: {
      async list(filter?: { categories?: string[] }) {
        const cat = filter?.categories?.[0] ?? "text-to-image";
        const base: Record<string, Array<[string, string]>> = {
          "text-to-image": [["fal-ai/flux/dev", "FLUX.1 [dev]"], ["fal-ai/flux/schnell", "FLUX.1 [schnell]"], ["fal-ai/recraft/v3", "Recraft V3"]],
          "text-to-video": [["fal-ai/mock-video/t2v-pro", "Mock Video Pro"], ["fal-ai/mock-video/t2v-fast", "Mock Video Fast"]],
          "image-to-video": [["fal-ai/mock-video/i2v", "Mock Animate"]],
          "text-to-audio": [["fal-ai/mock-music", "Mock Music"], ["fal-ai/mock-sfx", "Mock SFX"]],
          "text-to-speech": [["fal-ai/mock-tts", "Mock Voice"]],
          "image-to-3d": [["fal-ai/mock-3d", "Mock 3D"]],
        };
        const items = (base[cat] ?? []).map(([id, title]) => ({
          id, modelId: id, title, category: cat, shortDescription: `Sample ${cat} model (mock)`,
          thumbnailUrl: null, isFavorited: false,
        }));
        return { items, total: items.length };
      },
    },
    responses: {
      async create(req: AgentRequest, opts?: { idempotencyKey?: string }) {
        await sleep(300);
        return view(startRun(req, opts?.idempotencyKey));
      },
      stream: (id: string) => observe(id),
      async retrieve(id: string) {
        const run = runs.get(id);
        if (!run) throw new Error("Mock response not found");
        return view(run);
      },
      async answer(id: string, input: { input_request_id: string; answer: AgentAnswer }) {
        const run = runs.get(id);
        if (!run) throw new Error("Mock response not found");
        const a = input.answer;
        run.answeredAt = Date.now();
        if (a.kind === "answers") {
          const ans = a.answers[0];
          const labels: Record<string, string> = { square: "Square 1:1", portrait: "Portrait 9:16", landscape: "Landscape 16:9" };
          run.answerText = ans.text || labels[ans.selected_option_ids[0]] || null;
        }
        return view(run);
      },
      async cancel(id: string) {
        const run = runs.get(id);
        if (!run) throw new Error("Mock response not found");
        run.cancelledAt = Date.now();
        return view(run);
      },
    },
  };
  return client as unknown as AgentClient;
}
