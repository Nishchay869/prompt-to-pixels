"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Box, Download, Loader2, RotateCcw, Video } from "lucide-react";
import { onDownload } from "@/lib/download";

/** The bits of <model-viewer>'s element API we drive. */
type ModelViewerElement = HTMLElement & {
  cameraOrbit: string;
  jumpCameraToGoal: () => void;
  loaded?: boolean;
};

const SHAPES = [
  { id: "square", label: "Square", hint: "Instagram post", w: 1080, h: 1080 },
  { id: "tall", label: "Tall", hint: "Reels, TikTok, Stories", w: 1080, h: 1920 },
  { id: "wide", label: "Wide", hint: "YouTube, websites", w: 1920, h: 1080 },
] as const;
const BACKGROUNDS = [
  { id: "ink", label: "Charcoal", color: "#171717", text: "#efe9df" },
  { id: "forest", label: "Forest", color: "#06110c", text: "#efe9df" },
  { id: "ivory", label: "Ivory", color: "#efe9df", text: "#171717" },
  { id: "crimson", label: "Crimson", color: "#a31c1b", text: "#efe9df" },
] as const;
const LENGTHS = [6, 10] as const;
const MIME_CHOICES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

/**
 * Shows the 3D model and records a turntable video of it in the browser:
 * each frame the camera is stepped round the object, the frame is painted
 * onto a canvas with the chosen background and title, and MediaRecorder
 * encodes the canvas stream.
 */
export function TurntableRecorder({ glbUrl, title: defaultTitle }: { glbUrl: string; title: string }) {
  const viewer = useRef<ModelViewerElement | null>(null);
  const [lib, setLib] = useState<"loading" | "ready" | "failed">("loading");
  const [modelLoaded, setModelLoaded] = useState(false);
  const [shape, setShape] = useState<(typeof SHAPES)[number]["id"]>("square");
  const [bg, setBg] = useState<(typeof BACKGROUNDS)[number]["id"]>("ink");
  const [seconds, setSeconds] = useState<(typeof LENGTHS)[number]>(6);
  const [turns, setTurns] = useState<1 | 2>(1);
  const [title, setTitle] = useState(defaultTitle);
  const [recording, setRecording] = useState<number | null>(null); // progress 0..1
  const [clip, setClip] = useState<{ url: string; ext: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("@google/model-viewer")
      .then(() => !cancelled && setLib("ready"))
      .catch(() => !cancelled && setLib("failed"));
    return () => {
      cancelled = true;
    };
  }, []);

  // Track when the GLB has finished loading.
  useEffect(() => {
    const el = viewer.current;
    if (!el || lib !== "ready") return;
    const onLoad = () => setModelLoaded(true);
    el.addEventListener("load", onLoad);
    if (el.loaded) setModelLoaded(true);
    return () => el.removeEventListener("load", onLoad);
  }, [lib, glbUrl]);

  useEffect(() => () => void (clip && URL.revokeObjectURL(clip.url)), [clip]);

  const s = SHAPES.find((x) => x.id === shape)!;
  const b = BACKGROUNDS.find((x) => x.id === bg)!;

  const record = async () => {
    const mv = viewer.current;
    const src = mv ? displayCanvas(mv) : null;
    if (!mv || !src) {
      setError("The 3D view isn't ready yet. Wait a second and try again.");
      return;
    }
    const mime = MIME_CHOICES.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
    if (!mime) {
      setError("This browser can't record video. Try Chrome, Edge or Safari.");
      return;
    }
    setError(null);
    if (clip) URL.revokeObjectURL(clip.url);
    setClip(null);

    const out = document.createElement("canvas");
    out.width = s.w;
    out.height = s.h;
    const ctx = out.getContext("2d")!;
    const stream = out.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const finished = new Promise<void>((r) => (rec.onstop = () => r()));

    const fontPx = Math.round(Math.min(s.w, s.h) * 0.05);
    const draw = () => {
      ctx.fillStyle = b.color;
      ctx.fillRect(0, 0, s.w, s.h);
      // With a single viewer, model-viewer draws on its shared WebGL canvas,
      // which can be bigger than the element: copy only our top-left region.
      const ratio = src.width / Math.max(1, src.clientWidth);
      ctx.drawImage(src, 0, 0, Math.round(mv.clientWidth * ratio), Math.round(mv.clientHeight * ratio), 0, 0, s.w, s.h);
      if (title.trim()) {
        ctx.fillStyle = b.text;
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.font = `italic ${fontPx}px "Bodoni Moda", "Bodoni 72", Didot, Georgia, serif`;
        ctx.fillText(title.trim(), s.w / 2, s.h - fontPx * 1.6);
      }
    };

    const total = seconds * 1000;
    const startTheta = 0;
    mv.cameraOrbit = `${startTheta}deg 75deg 115%`;
    mv.jumpCameraToGoal();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    setRecording(0);
    rec.start(250);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        const t = Math.min(1, (now - t0) / total);
        // Ease in and out so the loop starts and ends gently.
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        mv.cameraOrbit = `${startTheta + 360 * turns * eased}deg 75deg 115%`;
        mv.jumpCameraToGoal();
        draw();
        setRecording(t);
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    rec.stop();
    await finished;
    setRecording(null);
    const blob = new Blob(chunks, { type: mime.split(";")[0] });
    setClip({ url: URL.createObjectURL(blob), ext: mime.startsWith("video/mp4") ? "mp4" : "webm" });
  };

  if (lib === "failed") {
    return (
      <a href={glbUrl} target="_blank" rel="noreferrer" download onClick={onDownload(glbUrl, "3d-model")} className="flex items-center gap-2 text-sm underline">
        <Box className="size-4" /> Download the 3D model
      </a>
    );
  }

  const chip = (on: boolean) =>
    clsx(
      "border px-3 py-1.5 text-left text-[13px] transition-colors disabled:opacity-40",
      on ? "border-ivory bg-ivory text-ink" : "border-rule text-ivory/85 hover:border-ivory/60",
    );

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <div className="lg:sticky lg:top-6">
          {clip ? (
            <video
              src={clip.url}
              autoPlay
              loop
              muted
              playsInline
              controls
              className="mx-auto max-h-[70vh] w-full object-contain"
              style={{ aspectRatio: `${s.w} / ${s.h}`, background: b.color }}
            />
          ) : (
            <div
              className="relative mx-auto max-h-[70vh] w-full overflow-hidden transition-[aspect-ratio] duration-500"
              style={{ aspectRatio: `${s.w} / ${s.h}`, background: b.color, maxWidth: shape === "tall" ? "24rem" : undefined }}
            >
              {lib === "ready" && (
                <model-viewer
                  ref={(el: HTMLElement | null) => {
                    viewer.current = el as ModelViewerElement | null;
                  }}
                  src={glbUrl}
                  alt={title || "3D object"}
                  camera-controls={recording === null ? "" : undefined}
                  auto-rotate={recording === null ? "" : undefined}
                  interaction-prompt="none"
                  shadow-intensity="1"
                  exposure="1.05"
                  camera-orbit="0deg 75deg 115%"
                  style={{ width: "100%", height: "100%", background: "transparent" }}
                />
              )}
              {(lib === "loading" || !modelLoaded) && (
                <div className="absolute inset-0 grid place-items-center" style={{ color: b.text }}>
                  <Loader2 className="size-5 animate-spin" />
                </div>
              )}
              {title.trim() && (
                <p
                  className="pointer-events-none absolute inset-x-0 bottom-[6%] text-center font-display italic"
                  style={{ color: b.text, fontSize: "clamp(14px, 3.2vw, 28px)" }}
                >
                  {title}
                </p>
              )}
              {recording !== null && (
                <div className="absolute inset-x-0 top-0 h-1 bg-black/20">
                  <div className="h-full bg-danger" style={{ width: `${recording * 100}%` }} />
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-stone">
            {clip ? "Your video. It loops here; the file plays once." : "Drag to turn it. Scroll to zoom."}
          </p>
        </div>
      </div>

      <div className="lg:col-span-6">
        <p className="font-display text-3xl italic">Your 3D object is ready.</p>
        <p className="mt-3 text-[15px] text-stone">Now make a video of it turning round. Choose how it should look.</p>

        <div className="mt-8 border-b border-rule">
          <fieldset className="border-t border-rule py-5">
            <legend className="text-[15px]">Shape</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {SHAPES.map((x) => (
                <button key={x.id} type="button" disabled={recording !== null} aria-pressed={shape === x.id} onClick={() => { setShape(x.id); setClip(null); }} className={chip(shape === x.id)}>
                  <span className="block">{x.label}</span>
                  <span className={clsx("block text-xs", shape === x.id ? "text-ink/60" : "text-stone")}>{x.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="border-t border-rule py-5">
            <legend className="text-[15px]">Background</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {BACKGROUNDS.map((x) => (
                <button key={x.id} type="button" disabled={recording !== null} aria-pressed={bg === x.id} onClick={() => { setBg(x.id); setClip(null); }} className={clsx(chip(bg === x.id), "flex items-center gap-2")}>
                  <span aria-hidden className="size-3.5 border border-ivory/30" style={{ background: x.color }} />
                  {x.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="border-t border-rule py-5">
            <legend className="text-[15px]">Length and speed</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {LENGTHS.map((l) => (
                <button key={l} type="button" disabled={recording !== null} aria-pressed={seconds === l} onClick={() => setSeconds(l)} className={chip(seconds === l)}>
                  {l} seconds
                </button>
              ))}
              <span className="w-px bg-rule" aria-hidden />
              {([1, 2] as const).map((n) => (
                <button key={n} type="button" disabled={recording !== null} aria-pressed={turns === n} onClick={() => setTurns(n)} className={chip(turns === n)}>
                  {n === 1 ? "One slow turn" : "Two turns"}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="border-t border-rule py-5">
            <label htmlFor="turntable-title" className="text-[15px]">
              Words on the video <span className="text-stone">(optional)</span>
            </label>
            <input
              id="turntable-title"
              value={title}
              maxLength={40}
              disabled={recording !== null}
              onChange={(e) => {
                setTitle(e.target.value);
                setClip(null);
              }}
              className="mt-3 w-full border border-rule bg-transparent px-3 py-2 text-sm text-ivory focus:border-ivory/60 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 border-l-2 border-danger/70 pl-3 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {clip ? (
            <>
              <a
                href={clip.url}
                download={`${(title || "3d-object").replace(/[^\w-]+/g, "-").toLowerCase()}.${clip.ext}`}
                className="flex items-center gap-2 bg-crimson px-5 py-3 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
              >
                <Download className="size-4" /> Download video
              </a>
              <button type="button" onClick={() => setClip(null)} className="flex items-center gap-2 border border-ivory/40 px-5 py-3 text-[13px] tracking-[0.08em] uppercase hover:border-ivory">
                <RotateCcw className="size-4" /> Make another
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!modelLoaded || recording !== null}
              onClick={record}
              className="flex items-center gap-2 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-50"
            >
              <Video className="size-4" />
              {recording !== null ? `Recording… ${Math.round(recording * 100)}%` : "Make the video"}
            </button>
          )}
          <a href={glbUrl} target="_blank" rel="noreferrer" download onClick={onDownload(glbUrl, "3d-model")} className="flex items-center gap-2 px-3 py-3 text-[13px] text-stone hover:text-ivory">
            <Box className="size-4" /> Download 3D file (.glb)
          </a>
        </div>
        <p className="mt-4 text-xs text-stone">The video is made right here in your browser. It doesn&apos;t use any credit.</p>
      </div>
    </div>
  );
}

/**
 * The canvas model-viewer is actually showing: its own 2D canvas, or (when it
 * is the only viewer on the page) the renderer's shared WebGL canvas. The
 * visible one carries the "show" class.
 */
function displayCanvas(mv: HTMLElement): HTMLCanvasElement | null {
  const all = Array.from(mv.shadowRoot?.querySelectorAll("canvas") ?? []);
  return all.find((c) => c.classList.contains("show")) ?? all.find((c) => c.clientWidth > 0) ?? null;
}
