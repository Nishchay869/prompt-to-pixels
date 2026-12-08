"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Download, Loader2, MessageSquare } from "lucide-react";
import { Dropzone, imageSize, StudioShell, useStartImage, type StudioImage } from "@/components/studio/shared";
import { useStudio } from "@/components/StudioProvider";
import { uploadFile } from "@/lib/upload";
import { onDownload } from "@/lib/download";
import { EXTEND_RATIOS, nearestRatio } from "@/lib/extend-ratios";

/**
 * Extend: grow a photo outward to any aspect ratio. A live frame shows where
 * the new area goes before anything is generated.
 */
/** The everyday shapes shown as buttons; the custom box reaches the rest. */
const RATIOS = EXTEND_RATIOS.filter(([w, h]) => Math.max(w, h) / Math.min(w, h) <= 2.4);
const ANCHORS = [
  { id: "center", label: "Centre" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "top", label: "Top" },
  { id: "bottom", label: "Bottom" },
] as const;
type AnchorId = (typeof ANCHORS)[number]["id"];

type Phase =
  | { k: "idle" }
  | { k: "uploading"; preview: string }
  | { k: "ready"; src: StudioImage }
  | { k: "running"; src: StudioImage }
  | { k: "done"; src: StudioImage; result: { url: string; width: number; height: number } };

export function ExtendStudio() {
  const router = useRouter();
  const { reuse } = useStudio();
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [ratio, setRatio] = useState<readonly [number, number]>([16, 9]);
  const [custom, setCustom] = useState({ w: "", h: "" });
  const [anchor, setAnchor] = useState<AnchorId>("center");
  const [room, setRoom] = useState(0);
  const [prompt, setPrompt] = useState("");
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

  const run = async () => {
    if (phase.k !== "ready" && phase.k !== "done") return;
    const { src } = phase;
    setError(null);
    setPhase({ k: "running", src });
    try {
      const res = await fetch("/api/extend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: src.url,
          width: src.width,
          height: src.height,
          ratioW: ratio[0],
          ratioH: ratio[1],
          anchor,
          room,
          prompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't extend the photo.");
      setPhase({ k: "done", src, result: data });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't extend the photo.");
      setPhase({ k: "ready", src });
    }
  };

  const applyCustom = () => {
    const w = Number(custom.w);
    const h = Number(custom.h);
    // The model has fixed shapes: snap to the closest, so the preview is exact.
    if (w >= 1 && h >= 1 && w <= 50 && h <= 50) setRatio(nearestRatio(w, h));
  };

  const src = phase.k === "ready" || phase.k === "running" || phase.k === "done" ? phase.src : null;

  return (
    <StudioShell
      name="Extend"
      eyebrow="Image extend"
      heading={
        <>
          Any frame, <em className="text-ivory/85 italic">without cropping.</em>
        </>
      }
      intro="Grow a photo outward to any aspect ratio. The original stays exactly as it is; the new area is painted to match it."
      onReset={phase.k === "idle" ? undefined : () => setPhase({ k: "idle" })}
      resetLabel="New photo"
      error={error}
    >
      {phase.k === "idle" ? (
        <Dropzone onFile={fromFile} inputRef={fileInput} hint="JPG, PNG or WEBP. Works best with a clear scene around the subject." />
      ) : phase.k === "uploading" ? (
        <div className="grid min-h-[340px] place-items-center border border-rule">
          <Loader2 className="size-5 animate-spin text-stone" />
        </div>
      ) : src ? (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {phase.k === "done" ? (
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={phase.result.url} alt="Extended photo" className="w-full border border-rule bg-ink-2 object-contain" />
                <figcaption className="mt-3 text-xs text-stone tabular-nums">
                  {phase.result.width} × {phase.result.height} px · saved to My creations
                </figcaption>
              </figure>
            ) : (
              <FramePreview src={src} ratio={ratio} anchor={anchor} room={room} busy={phase.k === "running"} />
            )}
          </div>

          <div className="space-y-8 lg:col-span-5">
            <Section n="01" title="Shape">
              <div className="flex flex-wrap gap-1.5">
                {RATIOS.map(([w, h]) => {
                  const on = ratio[0] === w && ratio[1] === h;
                  return (
                    <button
                      key={`${w}:${h}`}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setRatio([w, h])}
                      className={clsx(
                        "flex items-center gap-2 border px-2.5 py-1.5 text-[13px] tabular-nums transition-colors",
                        on ? "border-ivory/60 bg-ivory/[0.06] text-ivory" : "border-rule text-stone hover:text-ivory",
                      )}
                    >
                      <RatioGlyph w={w} h={h} />
                      {w}:{h}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-stone">
                Custom
                <input
                  inputMode="numeric"
                  value={custom.w}
                  onChange={(e) => setCustom((c) => ({ ...c, w: e.target.value.replace(/\D/g, "").slice(0, 2) }))}
                  onBlur={applyCustom}
                  placeholder="5"
                  aria-label="Custom ratio width"
                  className="w-12 border border-rule bg-transparent px-2 py-1 text-center text-ivory outline-none focus:border-ivory/40"
                />
                :
                <input
                  inputMode="numeric"
                  value={custom.h}
                  onChange={(e) => setCustom((c) => ({ ...c, h: e.target.value.replace(/\D/g, "").slice(0, 2) }))}
                  onBlur={applyCustom}
                  onKeyDown={(e) => e.key === "Enter" && applyCustom()}
                  placeholder="2"
                  aria-label="Custom ratio height"
                  className="w-12 border border-rule bg-transparent px-2 py-1 text-center text-ivory outline-none focus:border-ivory/40"
                />
                <span className="text-xs">Snaps to the nearest shape, up to 8:1.</span>
              </div>
            </Section>

            <Section n="02" title="Keep the photo">
              <div className="flex flex-wrap gap-1.5">
                {ANCHORS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={anchor === a.id}
                    onClick={() => setAnchor(a.id)}
                    className={clsx(
                      "border px-2.5 py-1.5 text-[13px] transition-colors",
                      anchor === a.id ? "border-ivory/60 bg-ivory/[0.06] text-ivory" : "border-rule text-stone hover:text-ivory",
                    )}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </Section>

            <Section n="03" title="Extra room">
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.05}
                value={room}
                onChange={(e) => setRoom(Number(e.target.value))}
                aria-label="Extra room around the photo"
                className="w-full accent-[#d4af37]"
              />
              <p className="mt-1 text-xs text-stone tabular-nums">{room === 0 ? "Just enough for the shape" : `+${Math.round(room * 100)}% wider view`}</p>
            </Section>

            <Section n="04" title="What goes in the new space" hint="Optional">
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={500}
                placeholder="e.g. more of the beach and sky"
                className="w-full border border-rule bg-transparent px-3 py-2 text-sm text-ivory outline-none placeholder:text-stone/70 focus:border-ivory/40"
              />
            </Section>

            <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-6">
              <button
                type="button"
                onClick={run}
                disabled={phase.k === "running"}
                className="group inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-60"
              >
                {phase.k === "running" ? <Loader2 className="size-4 animate-spin" /> : null}
                {phase.k === "running" ? "Extending…" : phase.k === "done" ? "Extend again" : `Extend to ${ratio[0]}:${ratio[1]}`}
                {phase.k !== "running" && <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />}
              </button>
              {phase.k === "done" && (
                <>
                  <a
                    href={phase.result.url}
                    download
                    target="_blank"
                    rel="noreferrer"
                    onClick={onDownload(phase.result.url, `extended-${ratio[0]}x${ratio[1]}`)}
                    className="flex items-center gap-2 border border-rule px-4 py-3 text-[13px] text-ivory hover:border-ivory/40"
                  >
                    <Download className="size-4" /> Download
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      reuse({ kind: "image", url: phase.result.url, mimeType: "image/png", name: "extended.png" });
                      router.push("/");
                    }}
                    className="flex items-center gap-2 px-3 py-3 text-[13px] text-stone hover:text-ivory"
                  >
                    <MessageSquare className="size-4" /> Use in chat
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </StudioShell>
  );
}

/** The new frame drawn around the photo, so the user sees the result's shape. */
function FramePreview({
  src,
  ratio,
  anchor,
  room,
  busy,
}: {
  src: StudioImage;
  ratio: readonly [number, number];
  anchor: AnchorId;
  room: number;
  busy: boolean;
}) {
  const target = ratio[0] / ratio[1];
  const grow = 1 + room;
  let cw = Math.max(src.width, src.height * target) * grow;
  let ch = cw / target;
  if (ch < src.height * grow) {
    ch = src.height * grow;
    cw = ch * target;
  }
  const w = (src.width / cw) * 100;
  const h = (src.height / ch) * 100;
  const left = anchor === "left" ? 0 : anchor === "right" ? 100 - w : (100 - w) / 2;
  const top = anchor === "top" ? 0 : anchor === "bottom" ? 100 - h : (100 - h) / 2;
  return (
    <figure>
      <div className="mx-auto max-h-[70vh]" style={{ aspectRatio: `${cw} / ${ch}`, maxWidth: `calc(70vh * ${cw / ch})` }}>
        <div className="relative size-full border border-dashed border-gold/50 bg-[repeating-linear-gradient(45deg,rgb(239_233_223/0.035)_0_8px,transparent_8px_16px)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src.preview}
            alt="Your photo"
            className={clsx("absolute object-cover shadow-2xl shadow-black/50", busy && "animate-pulse")}
            style={{ left: `${left}%`, top: `${top}%`, width: `${w}%`, height: `${h}%` }}
          />
        </div>
      </div>
      <figcaption className="mt-3 flex justify-between text-xs text-stone tabular-nums">
        <span>The hatched area is what gets painted.</span>
        <span>
          {ratio[0]}:{ratio[1]}
        </span>
      </figcaption>
    </figure>
  );
}

function RatioGlyph({ w, h }: { w: number; h: number }) {
  const s = 14 / Math.max(w, h);
  return <span aria-hidden className="inline-block border border-current" style={{ width: w * s, height: h * s }} />;
}

function Section({ n, title, hint, children }: { n: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="mb-3 flex items-baseline gap-3 text-[15px]">
        <span className="font-display text-gold italic">{n}</span>
        {title}
        {hint && <span className="text-xs text-stone">{hint}</span>}
      </p>
      {children}
    </section>
  );
}
