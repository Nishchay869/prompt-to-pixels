"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Download, Menu, MessageSquare, RotateCcw, Wand2 } from "lucide-react";
import { BackHome, Dropzone, ImageModelSelect, imageSize, useImageModel } from "@/components/studio/shared";
import { useStudio } from "@/components/StudioProvider";
import { Spiral } from "@/components/ui/Spiral";
import { BeforeAfter } from "@/components/landing/BeforeAfter";
import { uploadFile } from "@/lib/upload";
import {
  upscaleFactor,
  type EnhanceAnalysis,
  type EnhanceEvent,
  type EnhanceResult,
} from "@/lib/enhance-types";
import { onDownload } from "@/lib/download";

interface Source {
  /** Public https URL the models can read. */
  url: string;
  /** What we display (an object URL while uploading, then the same as url). */
  preview: string;
  width: number;
  height: number;
}

type Phase =
  | { k: "idle" }
  | { k: "uploading"; preview: string }
  | { k: "analyzing"; src: Source }
  | { k: "asking"; src: Source; analysis: EnhanceAnalysis }
  | { k: "running"; src: Source; stages: Array<"edit" | "upscale">; stage: number; startedAt: number }
  | { k: "done"; src: Source; result: EnhanceResult };

/** Typical seconds per stage, for the progress estimate. */
const STAGE_SECONDS = { edit: 25, upscale: 20 } as const;
const UPSCALES = [
  { value: 1, label: "Original size" },
  { value: 2, label: "2×" },
  { value: 4, label: "4×" },
] as const;

/**
 * Enhance studio: upload a photo → a vision model looks at it and asks a few
 * targeted questions with suggested answers → the chosen fixes are applied
 * and the result is upscaled for real pixel detail.
 */
export function EnhanceStudio() {
  const router = useRouter();
  const { reuse, setSidebarOpen } = useStudio();
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState("");
  const [upscale, setUpscale] = useState(2);
  const [model, setModel] = useImageModel("edit", "p2p.enhance.model");
  const fileInput = useRef<HTMLInputElement>(null);

  const analyze = useCallback(async (src: Source) => {
    setError(null);
    setPhase({ k: "analyzing", src });
    try {
      const res = await fetch("/api/enhance/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: src.url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't read the photo.");
      const analysis = data as EnhanceAnalysis;
      // Pre-select each question's recommended (first) answer.
      setChoice(Object.fromEntries(analysis.questions.map((q) => [q.id, 0])));
      setExtra("");
      // Small photos benefit most from 4×.
      setUpscale(Math.max(src.width, src.height) < 1600 ? 4 : 2);
      setPhase({ k: "asking", src, analysis });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read the photo.");
      setPhase({ k: "idle" });
    }
  }, []);

  const startFromFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setError("Choose an image file (JPG, PNG or WEBP).");
        return;
      }
      setError(null);
      const preview = URL.createObjectURL(file);
      setPhase({ k: "uploading", preview });
      try {
        const [{ url }, size] = await Promise.all([uploadFile(file), imageSize(preview)]);
        await analyze({ url, preview, ...size });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
        setPhase({ k: "idle" });
      }
    },
    [analyze],
  );

  const trySample = async () => {
    const blob = await fetch("/landing/after.jpg").then((r) => r.blob());
    void startFromFile(new File([blob], "sample.jpg", { type: blob.type || "image/jpeg" }));
  };

  const run = async () => {
    if (phase.k !== "asking") return;
    const { src, analysis } = phase;
    const instructions = analysis.questions
      .map((q) => q.options[choice[q.id] ?? 0]?.instruction ?? "")
      .filter((s) => s.trim());
    const stages: Array<"edit" | "upscale"> = [];
    if (instructions.length || extra.trim()) stages.push("edit");
    if (upscaleFactor(src.width, src.height, upscale)) stages.push("upscale");
    if (!stages.length) {
      setError("Pick at least one change, or an upscale.");
      return;
    }
    setError(null);
    setPhase({ k: "running", src, stages, stage: 0, startedAt: Date.now() });
    try {
      const res = await fetch("/api/enhance/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: src.url, width: src.width, height: src.height, instructions, extra, upscale, model }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Enhancement failed.");
      }
      for await (const ev of readNdjson<EnhanceEvent>(res.body)) {
        if (ev.type === "stage") {
          setPhase((p) =>
            p.k === "running" ? { ...p, stage: Math.max(0, p.stages.indexOf(ev.stage)), startedAt: Date.now() } : p,
          );
        } else if (ev.type === "done") {
          setPhase({ k: "done", src, result: ev.result });
        } else {
          throw new Error(ev.message);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enhancement failed.");
      setPhase({ k: "asking", src, analysis });
    }
  };

  const keepEditing = () => {
    if (phase.k !== "done") return;
    const { url, width, height } = phase.result;
    void analyze({ url, preview: url, width, height });
  };

  const sendToChat = () => {
    if (phase.k !== "done") return;
    reuse({ kind: "image", url: phase.result.url, mimeType: "image/png", name: "enhanced.png" });
    router.push("/");
  };

  const reset = () => {
    setError(null);
    setPhase({ k: "idle" });
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-ink text-ivory">
      <header className="flex h-14 items-center gap-2 border-b border-rule px-3 md:px-5">
        <button
          onClick={() => setSidebarOpen(true)}
          className="p-1.5 text-stone hover:text-ivory md:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <BackHome />
        <span aria-hidden className="h-4 w-px bg-rule" />
        <h1 className="text-sm">Enhance</h1>
        {phase.k !== "idle" && phase.k !== "uploading" && (
          <button onClick={reset} className="ml-auto flex items-center gap-1.5 text-[13px] text-stone hover:text-ivory">
            <RotateCcw className="size-3.5" /> New photo
          </button>
        )}
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex items-center gap-4 border-t border-rule pt-4 text-[11px] tracking-[0.2em] text-stone uppercase">
          <span className="font-display text-sm tracking-normal text-gold normal-case italic">Studio</span>
          <span>Photo enhance</span>
        </div>
        <h2 className="mt-8 max-w-3xl font-display text-[2.6rem] leading-[1.02] text-balance sm:text-[3.6rem]">
          Make the photo you have <em className="text-ivory/85 italic">better.</em>
        </h2>
        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-stone">
          Upload a product or outfit photo. We look at it, ask what you want fixed, then retouch it and upscale it
          to print resolution.
        </p>

        {error && (
          <p role="alert" className="mt-8 border-l-2 border-danger/70 pl-3 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="mt-12">
          {phase.k === "idle" ? (
            <Dropzone
              onFile={startFromFile}
              onSample={trySample}
              inputRef={fileInput}
              hint="JPG, PNG or WEBP. Product shots, flat-lays and on-model photos work best."
            />
          ) : (
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <div className="lg:sticky lg:top-6">
                  <Stage phase={phase} />
                </div>
              </div>
              <div className="lg:col-span-6">
                <Panel
                  phase={phase}
                  choice={choice}
                  setChoice={setChoice}
                  extra={extra}
                  setExtra={setExtra}
                  upscale={upscale}
                  setUpscale={setUpscale}
                  model={model}
                  setModel={setModel}
                  onRun={run}
                  onKeepEditing={keepEditing}
                  onSendToChat={sendToChat}
                  onReset={reset}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** Left column: the photo, with scanning / progress / compare overlays. */
function Stage({ phase }: { phase: Exclude<Phase, { k: "idle" }> }) {
  if (phase.k === "done") {
    const { src, result } = phase;
    return (
      <figure>
        <BeforeAfter
          before={{ src: src.preview, alt: "Original photo" }}
          after={{ src: result.url, alt: "Enhanced photo" }}
          aspect={`${result.width} / ${result.height}`}
          labels={["Original", "Enhanced"]}
          beforeBg="bg-ink-2"
          label="your photo"
        />
        <figcaption className="mt-3 text-xs text-stone">Drag to compare.</figcaption>
      </figure>
    );
  }
  const preview = phase.k === "uploading" ? phase.preview : phase.src.preview;
  const aspect = phase.k === "uploading" ? "4 / 5" : `${phase.src.width} / ${phase.src.height}`;
  return (
    <div className="relative overflow-hidden bg-ink-2" style={{ aspectRatio: aspect }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={preview}
        alt="Your photo"
        className={clsx(
          "absolute inset-0 size-full object-contain transition-[opacity,filter] duration-700",
          phase.k === "running" && "opacity-40 blur-[2px]",
        )}
      />
      {(phase.k === "uploading" || phase.k === "analyzing") && (
        <>
          <div aria-hidden className="enhance-scan absolute inset-x-0 h-24" />
          <p className="absolute bottom-3 left-3 bg-ink/70 px-2 py-1 text-xs text-ivory backdrop-blur">
            {phase.k === "uploading" ? "Uploading…" : "Looking at your photo…"}
          </p>
        </>
      )}
      {phase.k === "running" && <RunningOverlay phase={phase} />}
    </div>
  );
}

function RunningOverlay({ phase }: { phase: Extract<Phase, { k: "running" }> }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);
  const n = phase.stages.length;
  const current = phase.stages[phase.stage];
  const elapsed = (now - phase.startedAt) / 1000;
  const within = 0.95 * (1 - Math.exp((-2.4 * elapsed) / STAGE_SECONDS[current]));
  const pct = Math.min(99, Math.floor(((phase.stage + within) / n) * 100));
  return (
    <div
      role="progressbar"
      aria-label="Enhancing"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="absolute inset-0 grid place-items-center"
    >
      <div className="text-center">
        <div className="relative mx-auto grid size-36 place-items-center">
          <div className="absolute inset-0">
            <Spiral progress={pct} innerRadius={26} outerRadius={47} dots={32} turns={1.6} className="size-full" />
          </div>
          <span className="font-display text-4xl tabular-nums">
            {pct}
            <span className="text-base text-stone">%</span>
          </span>
        </div>
        <p className="mt-2 text-sm">{current === "edit" ? "Retouching" : "Upscaling"}</p>
        <p className="text-xs text-stone">
          Step {phase.stage + 1} of {n}
        </p>
      </div>
    </div>
  );
}

/** Right column: questions while asking, details while running, actions when done. */
function Panel(props: {
  phase: Exclude<Phase, { k: "idle" }>;
  choice: Record<string, number>;
  setChoice: (fn: (c: Record<string, number>) => Record<string, number>) => void;
  extra: string;
  setExtra: (s: string) => void;
  upscale: number;
  setUpscale: (n: number) => void;
  model: string;
  setModel: (id: string) => void;
  onRun: () => void;
  onKeepEditing: () => void;
  onSendToChat: () => void;
  onReset: () => void;
}) {
  const { phase } = props;

  if (phase.k === "uploading" || phase.k === "analyzing") {
    return (
      <div className="space-y-4" aria-busy="true">
        <p className="text-xs tracking-[0.15em] text-stone uppercase">Reading the photo</p>
        {[70, 90, 55].map((w) => (
          <div key={w} className="h-4 animate-pulse bg-ink-2" style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  }

  if (phase.k === "running") {
    return (
      <ol className="border-b border-rule">
        {phase.stages.map((s, i) => (
          <li key={s} className="flex items-baseline gap-4 border-t border-rule py-5">
            <span className={clsx("font-display text-lg italic", i <= phase.stage ? "text-gold" : "text-stone")}>
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className={i === phase.stage ? "text-ivory" : i < phase.stage ? "text-ivory/60" : "text-stone"}>
              {s === "edit" ? "Retouch with your choices" : "Upscale for detail"}
              {i < phase.stage && " · done"}
            </span>
          </li>
        ))}
      </ol>
    );
  }

  if (phase.k === "done") {
    const { src, result } = phase;
    const mp = ((result.width * result.height) / 1e6).toFixed(1);
    return (
      <div>
        <p className="font-display text-3xl italic">Done.</p>
        <dl className="mt-8 grid grid-cols-2 border-t border-rule">
          <div className="border-b border-rule py-4">
            <dt className="text-xs tracking-[0.15em] text-stone uppercase">Before</dt>
            <dd className="mt-1 tabular-nums">
              {src.width} × {src.height} px
            </dd>
          </div>
          <div className="border-b border-l border-rule py-4 pl-5">
            <dt className="text-xs tracking-[0.15em] text-stone uppercase">After</dt>
            <dd className="mt-1 tabular-nums">
              {result.width} × {result.height} px · {mp} MP
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-stone">Applied: {result.steps.join(", ") || "nothing"}.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href={result.url}
            download="enhanced.png"
            onClick={onDownload(result.url, "enhanced")}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 bg-crimson px-5 py-3 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
          >
            <Download className="size-4" /> Download
          </a>
          <button
            type="button"
            onClick={props.onKeepEditing}
            className="flex items-center gap-2 border border-ivory/40 px-5 py-3 text-[13px] tracking-[0.08em] uppercase hover:border-ivory"
          >
            <Wand2 className="size-4" /> Keep editing
          </button>
          <button
            type="button"
            onClick={props.onSendToChat}
            className="flex items-center gap-2 px-3 py-3 text-[13px] text-stone hover:text-ivory"
          >
            <MessageSquare className="size-4" /> Use in a chat
          </button>
        </div>
      </div>
    );
  }

  // asking
  const { analysis, src } = phase;
  const factor = upscaleFactor(src.width, src.height, props.upscale);
  return (
    <div>
      <p className="text-xs tracking-[0.15em] text-stone uppercase">{analysis.subject}</p>
      <p className="mt-3 font-display text-2xl leading-snug">{analysis.summary}</p>
      {analysis.issues.length > 0 && (
        <ul className="mt-5 space-y-1.5 text-sm text-stone">
          {analysis.issues.map((i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden className="text-gold">—</span>
              {i}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-10 border-b border-rule">
        {analysis.questions.map((q, qi) => (
          <fieldset key={q.id} className="border-t border-rule py-6">
            <legend className="sr-only">{q.question}</legend>
            <p className="flex gap-3 text-[17px]">
              <span className="font-display text-gold italic">{String(qi + 1).padStart(2, "0")}</span>
              {q.question}
            </p>
            {q.why && <p className="mt-1 pl-8 text-sm text-stone">{q.why}</p>}
            <div className="mt-4 flex flex-wrap gap-2 pl-8">
              {q.options.map((o, oi) => {
                const on = (props.choice[q.id] ?? 0) === oi;
                return (
                  <button
                    key={o.label}
                    type="button"
                    aria-pressed={on}
                    title={o.instruction || "Leave unchanged"}
                    onClick={() => props.setChoice((c) => ({ ...c, [q.id]: oi }))}
                    className={clsx(
                      "border px-3 py-1.5 text-[13px] transition-colors",
                      on ? "border-ivory bg-ivory text-ink" : "border-rule text-ivory/80 hover:border-ivory/60",
                    )}
                  >
                    {o.label}
                    {oi === 0 && o.instruction && <span className={on ? "text-ink/60" : "text-gold"}> · suggested</span>}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="border-t border-rule py-6">
          <label htmlFor="enhance-extra" className="flex gap-3 text-[17px]">
            <span className="font-display text-gold italic">{String(analysis.questions.length + 1).padStart(2, "0")}</span>
            Anything else?
          </label>
          <textarea
            id="enhance-extra"
            value={props.extra}
            onChange={(e) => props.setExtra(e.target.value)}
            rows={2}
            placeholder="e.g. remove the tag on the sleeve, make the shadow softer"
            className="mt-3 ml-8 w-[calc(100%-2rem)] resize-none border border-rule bg-transparent px-3 py-2 text-sm text-ivory placeholder:text-stone/70 focus:border-ivory/60 focus:outline-none"
          />
        </div>

        <fieldset className="border-t border-rule py-6">
          <legend className="sr-only">Upscale</legend>
          <p className="flex gap-3 text-[17px]">
            <span className="font-display text-gold italic">{String(analysis.questions.length + 2).padStart(2, "0")}</span>
            How big should it be?
          </p>
          <p className="mt-1 pl-8 text-sm text-stone">
            Now {src.width} × {src.height} px. Upscaling adds real detail, not just bigger pixels.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 pl-8">
            {UPSCALES.map((u) => {
              const f = upscaleFactor(src.width, src.height, u.value);
              const disabled = u.value > 1 && !f;
              const on = props.upscale === u.value;
              return (
                <button
                  key={u.value}
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  onClick={() => props.setUpscale(u.value)}
                  className={clsx(
                    "border px-3 py-1.5 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-30",
                    on ? "border-ivory bg-ivory text-ink" : "border-rule text-ivory/80 hover:border-ivory/60",
                  )}
                >
                  {u.label}
                  {u.value > 1 && f > 0 && (
                    <span className={on ? "text-ink/60" : "text-stone"}>
                      {" "}
                      · {Math.round(src.width * f)} × {Math.round(src.height * f)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {factor > 0 && factor < props.upscale && (
            <p className="mt-2 pl-8 text-xs text-stone">Capped at {factor}× to stay within 4096 px.</p>
          )}
        </fieldset>
      </div>

      <ImageModelSelect kind="edit" value={props.model} onChange={props.setModel} className="mt-8" />

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={props.onRun}
          className="group inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
        >
          Enhance photo
          <span aria-hidden className="transition-transform group-hover:translate-x-1">
            →
          </span>
        </button>
        <button type="button" onClick={props.onReset} className="text-[13px] text-stone hover:text-ivory">
          Use a different photo
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

async function* readNdjson<T>(body: ReadableStream<Uint8Array>): AsyncGenerator<T> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) yield JSON.parse(line) as T;
    }
  }
  if (buf.trim()) yield JSON.parse(buf) as T;
}
