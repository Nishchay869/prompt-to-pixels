"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Download, MessageSquare, RotateCcw, X } from "lucide-react";
import { useStudio } from "@/components/StudioProvider";
import { Spiral } from "@/components/ui/Spiral";
import { Photo } from "@/components/landing/primitives";
import { BeforeAfter } from "@/components/landing/BeforeAfter";
import { Dropzone, imageSize, ImageModelSelect, useImageModel } from "@/components/studio/shared";
import { uploadFile } from "@/lib/upload";
import { upscaleFactor, type EnhanceEvent, type EnhanceResult } from "@/lib/enhance-types";
import { CATEGORIES, templateImage, type Template } from "./data";
import { onDownload } from "@/lib/download";

interface Source {
  url: string;
  preview: string;
  width: number;
  height: number;
}

type Phase =
  | { k: "pick" }
  | { k: "uploading"; preview: string }
  | { k: "ready"; src: Source }
  | { k: "running"; src: Source; startedAt: number }
  | { k: "done"; src: Source; result: EnhanceResult };

/** Typical seconds for one template edit, for the progress estimate. */
const EXPECTED_SECONDS = 25;

/**
 * Use a template: see the example, add your own photo, (optionally tweak the
 * prompt), get your photo in that style.
 */
export function TemplateDialog({ template, onClose }: { template: Template; onClose: () => void }) {
  const router = useRouter();
  const { reuse } = useStudio();
  const [phase, setPhase] = useState<Phase>({ k: "pick" });
  const [prompt, setPrompt] = useState(template.prompt);
  const [showPrompt, setShowPrompt] = useState(false);
  const [upscale, setUpscale] = useState(false);
  const [model, setModel] = useImageModel("edit", "p2p.template.model");
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const category = CATEGORIES.find((c) => c.id === template.category);

  // Escape closes; lock page scroll behind the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && phase.k !== "running" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, phase.k]);

  const addPhoto = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please choose a photo (JPG, PNG or WEBP).");
      return;
    }
    setError(null);
    const preview = URL.createObjectURL(file);
    setPhase({ k: "uploading", preview });
    try {
      const [{ url }, size] = await Promise.all([uploadFile(file), imageSize(preview)]);
      setPhase({ k: "ready", src: { url, preview, ...size } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      setPhase({ k: "pick" });
    }
  };

  const run = async () => {
    if (phase.k !== "ready" || !prompt.trim()) return;
    const { src } = phase;
    setError(null);
    setPhase({ k: "running", src, startedAt: Date.now() });
    try {
      const res = await fetch("/api/enhance/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: src.url,
          width: src.width,
          height: src.height,
          instructions: [prompt.trim()],
          extra: "",
          upscale: upscale ? 2 : 0,
          mode: "template",
          model,
        }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Something went wrong. Try again.");
      }
      const reader = res.body.getReader();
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
          if (!line) continue;
          const ev = JSON.parse(line) as EnhanceEvent;
          if (ev.type === "done") setPhase({ k: "done", src, result: ev.result });
          else if (ev.type === "error") throw new Error(ev.message);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setPhase({ k: "ready", src });
    }
  };

  const canUpscale = phase.k === "ready" && upscaleFactor(phase.src.width, phase.src.height, 2) > 0;

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-3 sm:p-6">
      <button aria-label="Close" className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => phase.k !== "running" && onClose()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${template.title} template`}
        className="relative max-h-[92dvh] w-full max-w-5xl overflow-y-auto border border-rule bg-ink text-ivory shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-rule px-5 py-3">
          <p className="text-[11px] tracking-[0.2em] text-stone uppercase">
            Template · {category?.label}
          </p>
          <button onClick={onClose} disabled={phase.k === "running"} className="p-1 text-stone hover:text-ivory disabled:opacity-40" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="grid gap-8 p-5 sm:p-8 md:grid-cols-2">
          {/* Left: the example, or the user's photo / result */}
          <div>
            {phase.k === "done" ? (
              <BeforeAfter
                before={{ src: phase.src.preview, alt: "Your photo" }}
                after={{ src: phase.result.url, alt: `Your photo as ${template.title}` }}
                aspect={`${phase.result.width} / ${phase.result.height}`}
                labels={["Yours", template.title]}
                beforeBg="bg-ink-2"
                label="your photo"
              />
            ) : phase.k === "pick" ? (
              <Photo src={templateImage(template)} hint={`Example for “${template.title}”`} alt={`${template.title} example`} className="aspect-[2/3]" />
            ) : (
              <div className="relative overflow-hidden bg-ink-2" style={{ aspectRatio: phase.k === "uploading" ? "4 / 5" : `${phase.src.width} / ${phase.src.height}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={phase.k === "uploading" ? phase.preview : phase.src.preview}
                  alt="Your photo"
                  className={clsx("absolute inset-0 size-full object-contain transition-[opacity,filter] duration-700", phase.k === "running" && "opacity-40 blur-[2px]")}
                />
                {phase.k === "uploading" && <div aria-hidden className="enhance-scan absolute inset-x-0 h-24" />}
                {phase.k === "running" && <Progress startedAt={phase.startedAt} upscale={upscale} />}
                {phase.k === "ready" && (
                  <div className="absolute right-3 bottom-3 w-20 border border-ivory/60 shadow-lg">
                    <Photo src={templateImage(template)} hint="" alt="" className="aspect-[2/3]" />
                  </div>
                )}
              </div>
            )}
            {phase.k === "pick" && <p className="mt-2 text-xs text-stone">Example made with this template.</p>}
          </div>

          {/* Right: steps */}
          <div className="flex flex-col">
            <h2 className="font-display text-4xl leading-tight italic">{template.title}</h2>
            <p className="mt-2 text-[15px] text-stone">{category?.blurb}</p>

            {error && (
              <p role="alert" className="mt-5 border-l-2 border-danger/70 pl-3 text-sm text-danger">
                {error}
              </p>
            )}

            {phase.k === "pick" || phase.k === "uploading" ? (
              <div className="mt-8">
                <Dropzone
                  onFile={addPhoto}
                  inputRef={fileInput}
                  title={phase.k === "uploading" ? "Uploading…" : "Add your photo"}
                  hint={`Works best with: ${template.bestWith.toLowerCase()}.`}
                />
              </div>
            ) : phase.k === "done" ? (
              <div className="mt-8">
                <p className="font-display text-2xl italic">Here&apos;s your photo.</p>
                <p className="mt-2 text-sm text-stone">Drag the line on the picture to compare.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href={phase.result.url}
                    download={`${template.id}.png`}
                    onClick={onDownload(phase.result.url, template.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 bg-crimson px-5 py-3 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
                  >
                    <Download className="size-4" /> Download
                  </a>
                  <button
                    type="button"
                    onClick={() => setPhase({ k: "ready", src: phase.src })}
                    className="flex items-center gap-2 border border-ivory/40 px-5 py-3 text-[13px] tracking-[0.08em] uppercase hover:border-ivory"
                  >
                    <RotateCcw className="size-4" /> Try again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      reuse({ kind: "image", url: phase.result.url, mimeType: "image/png", name: `${template.id}.png` });
                      onClose();
                      router.push("/");
                    }}
                    className="flex items-center gap-2 px-3 py-3 text-[13px] text-stone hover:text-ivory"
                  >
                    <MessageSquare className="size-4" /> Keep editing in chat
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-8">
                <div className="border-y border-rule py-4">
                  <button type="button" onClick={() => setShowPrompt((v) => !v)} className="flex w-full items-center justify-between text-[15px]">
                    The prompt <span className="text-xs text-stone">{showPrompt ? "Hide" : "See or change it"}</span>
                  </button>
                  {showPrompt && (
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      disabled={phase.k === "running"}
                      rows={6}
                      className="mt-3 w-full resize-y border border-rule bg-transparent px-3 py-2 text-sm leading-relaxed text-ivory focus:border-ivory/60 focus:outline-none"
                    />
                  )}
                </div>
                <label className={clsx("mt-4 flex items-center gap-3 text-sm", !canUpscale && phase.k === "ready" && "opacity-40")}>
                  <input
                    type="checkbox"
                    checked={upscale && (canUpscale || phase.k === "running")}
                    disabled={!canUpscale}
                    onChange={(e) => setUpscale(e.target.checked)}
                    className="size-4 accent-[var(--color-ivory)]"
                  />
                  Also make it sharper and bigger (2×)
                </label>
                <ImageModelSelect
                  kind="edit"
                  value={model}
                  onChange={setModel}
                  disabled={phase.k === "running"}
                  className="mt-4"
                />
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={run}
                    disabled={phase.k === "running" || !prompt.trim()}
                    className="group inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-60"
                  >
                    {phase.k === "running" ? "Working on it…" : `Make it ${template.title.toLowerCase()}`}
                    {phase.k !== "running" && <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>}
                  </button>
                  {phase.k === "ready" && (
                    <button type="button" onClick={() => setPhase({ k: "pick" })} className="text-[13px] text-stone hover:text-ivory">
                      Use a different photo
                    </button>
                  )}
                </div>
                <p className="mt-4 text-xs text-stone">Takes about half a minute. Uses your fal credit.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Progress({ startedAt, upscale }: { startedAt: number; upscale: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);
  const expected = EXPECTED_SECONDS + (upscale ? 20 : 0);
  const pct = Math.min(97, Math.floor(97 * (1 - Math.exp((-2.4 * ((now - startedAt) / 1000)) / expected))));
  return (
    <div role="progressbar" aria-label="Applying the template" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="absolute inset-0 grid place-items-center">
      <div className="relative grid size-32 place-items-center">
        <div className="absolute inset-0">
          <Spiral progress={pct} innerRadius={26} outerRadius={47} dots={32} turns={1.6} className="size-full" />
        </div>
        <span className="font-display text-3xl tabular-nums">
          {pct}
          <span className="text-sm text-stone">%</span>
        </span>
      </div>
    </div>
  );
}
