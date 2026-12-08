"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Check, Download, Loader2, MessageSquare } from "lucide-react";
import {
  Dropzone,
  imageSize,
  ImageModelSelect,
  readNdjson,
  StudioShell,
  useImageModel,
  useStartImage,
  type StudioImage,
} from "@/components/studio/shared";
import { BeforeAfter } from "@/components/landing/BeforeAfter";
import { useStudio } from "@/components/StudioProvider";
import { uploadFile } from "@/lib/upload";
import { onDownload } from "@/lib/download";
import type { EnhanceEvent, EnhanceResult } from "@/lib/enhance-types";

/**
 * Retouch: pick the fixes you want (any combination), add your own, and get a
 * clean retouch that keeps the person, product and composition. Runs through
 * the Enhance pipeline ("retouch" mode), which saves to My creations.
 */
const FIXES = [
  { id: "blemish", label: "Remove blemishes", instruction: "Remove blemishes, spots and small skin marks while keeping natural skin texture." },
  { id: "skin", label: "Smooth skin, naturally", instruction: "Gently even out skin tone and smooth skin while keeping pores and natural texture; no plastic look." },
  { id: "light", label: "Even the lighting", instruction: "Even out the lighting: lift harsh shadows, soften blown highlights, keep it natural." },
  { id: "color", label: "Fix colour", instruction: "Correct white balance and colour cast so colours look true to life." },
  { id: "clutter", label: "Remove background clutter", instruction: "Remove distracting objects and clutter from the background; keep the setting." },
  { id: "creases", label: "Steam out creases", instruction: "Remove creases and wrinkles from clothing and fabric while keeping its texture." },
  { id: "hair", label: "Tidy stray hairs", instruction: "Remove stray and flyaway hairs for a tidy, natural look." },
  { id: "eyes", label: "Brighten eyes & teeth", instruction: "Subtly brighten the whites of the eyes and teeth; keep it natural." },
] as const;

type Phase =
  | { k: "idle" }
  | { k: "uploading"; preview: string }
  | { k: "ready"; src: StudioImage }
  | { k: "running"; src: StudioImage }
  | { k: "done"; src: StudioImage; result: EnhanceResult };

export function RetouchStudio() {
  const router = useRouter();
  const { reuse } = useStudio();
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>(["blemish", "light", "color"]);
  const [extra, setExtra] = useState("");
  const [model, setModel] = useImageModel("edit", "p2p.retouch.model");
  const fileInput = useRef<HTMLInputElement>(null);

  useStartImage((src) => setPhase({ k: "ready", src }));

  const fromFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return setError("Please choose a photo (JPG, PNG or WEBP).");
    setError(null);
    const preview = URL.createObjectURL(file);
    setPhase({ k: "uploading", preview });
    try {
      const [{ url }, size] = await Promise.all([uploadFile(file), imageSize(preview)]);
      setPhase({ k: "ready", src: { url, preview, ...size } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      setPhase({ k: "idle" });
    }
  };

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const run = async () => {
    if (phase.k !== "ready" && phase.k !== "done") return;
    const { src } = phase;
    const instructions = FIXES.filter((f) => picked.includes(f.id)).map((f) => f.instruction);
    if (!instructions.length && !extra.trim()) return setError("Pick at least one fix, or describe one.");
    setError(null);
    setPhase({ k: "running", src });
    try {
      const res = await fetch("/api/enhance/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: src.url, width: src.width, height: src.height, instructions, extra, upscale: 0, model }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Retouch failed.");
      }
      for await (const ev of readNdjson<EnhanceEvent>(res.body)) {
        if (ev.type === "done") setPhase({ k: "done", src, result: ev.result });
        else if (ev.type === "error") throw new Error(ev.message);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Retouch failed.");
      setPhase({ k: "ready", src });
    }
  };

  const src = phase.k === "ready" || phase.k === "running" || phase.k === "done" ? phase.src : null;

  return (
    <StudioShell
      name="Retouch"
      eyebrow="Photo retouch"
      heading={
        <>
          A clean retouch, <em className="text-ivory/85 italic">nothing invented.</em>
        </>
      }
      intro="Choose the fixes you want. The person, product and composition stay exactly as they are; only what you pick changes."
      onReset={phase.k === "idle" ? undefined : () => setPhase({ k: "idle" })}
      resetLabel="New photo"
      error={error}
    >
      {phase.k === "idle" ? (
        <Dropzone onFile={fromFile} inputRef={fileInput} hint="JPG, PNG or WEBP. Portraits, products and on-model shots." />
      ) : phase.k === "uploading" ? (
        <div className="grid min-h-[340px] place-items-center border border-rule">
          <Loader2 className="size-5 animate-spin text-stone" />
        </div>
      ) : src ? (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {phase.k === "done" ? (
              <BeforeAfter
                before={{ src: src.preview, alt: "Before" }}
                after={{ src: phase.result.url, alt: "After retouch" }}
                label="Drag to compare"
                aspect={`${src.width} / ${src.height}`}
                beforeBg="bg-ink-2"
              />
            ) : (
              <figure className="relative border border-rule bg-ink-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src.preview} alt="Your photo" className={clsx("mx-auto max-h-[70vh] object-contain", phase.k === "running" && "animate-pulse")} />
                {phase.k === "running" && (
                  <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-ink/80 px-4 py-2.5 text-[13px] text-ivory backdrop-blur">
                    <Loader2 className="size-3.5 animate-spin text-gold" /> Retouching… about half a minute
                  </figcaption>
                )}
              </figure>
            )}
          </div>

          <div className="space-y-8 lg:col-span-5">
            <section>
              <p className="mb-3 flex items-baseline gap-3 text-[15px]">
                <span className="font-display text-gold italic">01</span>Fixes
                <span className="text-xs text-stone">Pick any</span>
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {FIXES.map((f) => {
                  const on = picked.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(f.id)}
                      className={clsx(
                        "flex items-center gap-2.5 border px-3 py-2.5 text-left text-[13px] transition-colors",
                        on ? "border-ivory/60 bg-ivory/[0.06] text-ivory" : "border-rule text-stone hover:text-ivory",
                      )}
                    >
                      <span className={clsx("grid size-4 shrink-0 place-items-center border", on ? "border-ivory bg-ivory text-ink" : "border-rule")}>
                        {on && <Check className="size-3" />}
                      </span>
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <p className="mb-3 flex items-baseline gap-3 text-[15px]">
                <span className="font-display text-gold italic">02</span>Anything else
                <span className="text-xs text-stone">Optional</span>
              </p>
              <input
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                maxLength={600}
                placeholder="e.g. remove the logo on the cup"
                className="w-full border border-rule bg-transparent px-3 py-2 text-sm text-ivory outline-none placeholder:text-stone/70 focus:border-ivory/40"
              />
            </section>

            <ImageModelSelect kind="edit" value={model} onChange={setModel} disabled={phase.k === "running"} />

            <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-6">
              <button
                type="button"
                onClick={run}
                disabled={phase.k === "running"}
                className="group inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-60"
              >
                {phase.k === "running" && <Loader2 className="size-4 animate-spin" />}
                {phase.k === "running" ? "Retouching…" : phase.k === "done" ? "Retouch again" : "Retouch photo"}
                {phase.k !== "running" && <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />}
              </button>
              {phase.k === "done" && (
                <>
                  <a
                    href={phase.result.url}
                    download
                    target="_blank"
                    rel="noreferrer"
                    onClick={onDownload(phase.result.url, "retouched")}
                    className="flex items-center gap-2 border border-rule px-4 py-3 text-[13px] text-ivory hover:border-ivory/40"
                  >
                    <Download className="size-4" /> Download
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      reuse({ kind: "image", url: phase.result.url, mimeType: "image/png", name: "retouched.png" });
                      router.push("/");
                    }}
                    className="flex items-center gap-2 px-3 py-3 text-[13px] text-stone hover:text-ivory"
                  >
                    <MessageSquare className="size-4" /> Use in chat
                  </button>
                </>
              )}
            </div>
            {phase.k === "done" && <p className="text-xs text-stone">Saved to My creations.</p>}
          </div>
        </div>
      ) : null}
    </StudioShell>
  );
}
