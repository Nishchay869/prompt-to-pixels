"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Download, Menu, MessageSquare, RotateCcw, Shuffle } from "lucide-react";
import { useStudio } from "@/components/StudioProvider";
import { Spiral } from "@/components/ui/Spiral";
import { BackHome, Dropzone, imageSize } from "@/components/studio/shared";
import { uploadFile } from "@/lib/upload";
import type { AnimateIdeas, AnimateStatus, AnimateStyle } from "@/lib/animate-types";
import { onDownload } from "@/lib/download";

interface Source {
  url: string;
  preview: string;
  width: number;
  height: number;
}

type Phase =
  | { k: "idle" }
  | { k: "uploading"; preview: string }
  | { k: "reading"; src: Source }
  | { k: "choosing"; src: Source; ideas: AnimateIdeas }
  | { k: "making"; src: Source; ideas: AnimateIdeas; requestId: string; startedAt: number; status: AnimateStatus }
  | { k: "done"; src: Source; ideas: AnimateIdeas; videoUrl: string };

const STYLES: Array<{ id: AnimateStyle; label: string; hint: string }> = [
  { id: "keep", label: "Keep it as it is", hint: "Same look as your picture" },
  { id: "cinematic", label: "Like a movie", hint: "Smooth camera, film colours" },
  { id: "anime", label: "Anime", hint: "Drawn, Japanese animation style" },
  { id: "dreamy", label: "Dreamy", hint: "Soft glow, slow and floaty" },
];

const KIND_WORDS: Record<AnimateIdeas["kind"], string> = {
  photo: "a photo",
  anime: "an anime picture",
  illustration: "a drawing",
  product: "a product photo",
};

/**
 * Photo → video, in plain English: add a picture, pick how it should move
 * (with AI ideas for this picture), get a short clip.
 */
export function AnimateStudio() {
  const router = useRouter();
  const { reuse, setSidebarOpen } = useStudio();
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [idea, setIdea] = useState(0); // index into ideas, or -1 for "my own words"
  const [ownWords, setOwnWords] = useState("");
  const [style, setStyle] = useState<AnimateStyle>("keep");
  const [duration, setDuration] = useState<5 | 10>(5);
  const fileInput = useRef<HTMLInputElement>(null);

  const read = useCallback(async (src: Source) => {
    setError(null);
    setPhase({ k: "reading", src });
    try {
      const res = await fetch("/api/animate/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: src.url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "We couldn't look at that picture.");
      const ideas = data as AnimateIdeas;
      setIdea(0);
      setOwnWords("");
      setStyle("keep");
      setPhase({ k: "choosing", src, ideas });
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't look at that picture.");
      setPhase({ k: "idle" });
    }
  }, []);

  const startFromFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setError("Please choose a picture (JPG, PNG or WEBP).");
        return;
      }
      setError(null);
      const preview = URL.createObjectURL(file);
      setPhase({ k: "uploading", preview });
      try {
        const [{ url }, size] = await Promise.all([uploadFile(file), imageSize(preview)]);
        await read({ url, preview, ...size });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
        setPhase({ k: "idle" });
      }
    },
    [read],
  );

  const trySample = async () => {
    const blob = await fetch("/landing/cat-hats.jpg").then((r) => r.blob());
    void startFromFile(new File([blob], "sample.jpg", { type: blob.type || "image/jpeg" }));
  };

  const make = async () => {
    if (phase.k !== "choosing") return;
    const { src, ideas } = phase;
    const motion = idea === -1 ? ownWords.trim() : ideas.ideas[idea]?.prompt ?? "";
    if (!motion) {
      setError("Tell us how the picture should move.");
      return;
    }
    setError(null);
    try {
      const res = await fetch("/api/animate/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: src.url, motion, style, duration, kind: ideas.kind }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "We couldn't start the video.");
      setPhase({
        k: "making",
        src,
        ideas,
        requestId: data.requestId,
        startedAt: Date.now(),
        status: { state: "waiting", position: 0 },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't start the video.");
    }
  };

  // Poll the job every 3 seconds while it's being made.
  const requestId = phase.k === "making" ? phase.requestId : null;
  useEffect(() => {
    if (!requestId) return;
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/animate/status?id=${encodeURIComponent(requestId)}`);
        const s = (await res.json()) as AnimateStatus & { error?: string };
        if (stop) return;
        if (!res.ok) throw new Error(s.error ?? "Lost track of the video.");
        if (s.state === "failed") setError(s.message);
        setPhase((p) => {
          if (p.k !== "making" || p.requestId !== requestId) return p;
          if (s.state === "done") return { k: "done", src: p.src, ideas: p.ideas, videoUrl: s.videoUrl };
          if (s.state === "failed") return { k: "choosing", src: p.src, ideas: p.ideas };
          return { ...p, status: s };
        });
      } catch (e) {
        // Network blips: keep polling; the job keeps running on fal.
        if (!stop) console.warn("[animate] status", e);
      }
    };
    void tick();
    const id = setInterval(tick, 3000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [requestId]);

  const reset = () => {
    setError(null);
    setPhase({ k: "idle" });
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-ink text-ivory">
      <header className="flex h-14 items-center gap-2 border-b border-rule px-3 md:px-5">
        <button onClick={() => setSidebarOpen(true)} className="p-1.5 text-stone hover:text-ivory md:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <BackHome />
        <span aria-hidden className="h-4 w-px bg-rule" />
        <h1 className="text-sm">Photo to video</h1>
        {phase.k !== "idle" && phase.k !== "uploading" && (
          <button onClick={reset} className="ml-auto flex items-center gap-1.5 text-[13px] text-stone hover:text-ivory">
            <RotateCcw className="size-3.5" /> New picture
          </button>
        )}
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex items-center gap-4 border-t border-rule pt-4 text-[11px] tracking-[0.2em] text-stone uppercase">
          <span className="font-display text-sm tracking-normal text-gold normal-case italic">Studio</span>
          <span>Photo to video</span>
        </div>
        <h2 className="mt-8 max-w-3xl font-display text-[2.6rem] leading-[1.02] text-balance sm:text-[3.6rem]">
          Make any picture <em className="text-ivory/85 italic">move.</em>
        </h2>
        <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-stone">
          Add a photo, an anime picture or a drawing. Tell us how it should move, or pick one of our ideas. In about
          two minutes you get a short video.
        </p>
        <ol className="mt-8 flex flex-wrap gap-x-8 gap-y-2 text-sm text-stone">
          {["Add a picture", "Choose how it moves", "Get your video"].map((t, i) => (
            <li key={t} className="flex items-baseline gap-2">
              <span className="font-display text-gold italic">{i + 1}</span> {t}
            </li>
          ))}
        </ol>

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
              title="Drop your picture here"
              hint="Any photo, anime picture or drawing. JPG, PNG or WEBP."
              sampleLabel="Try our picture"
            />
          ) : (
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <div className="lg:sticky lg:top-6">
                  <Screen phase={phase} duration={duration} />
                </div>
              </div>
              <div className="lg:col-span-6">
                {phase.k === "uploading" || phase.k === "reading" ? (
                  <div className="space-y-4" aria-busy="true">
                    <p className="text-xs tracking-[0.15em] text-stone uppercase">Looking at your picture…</p>
                    {[70, 90, 55].map((w) => (
                      <div key={w} className="h-4 animate-pulse bg-ink-2" style={{ width: `${w}%` }} />
                    ))}
                  </div>
                ) : phase.k === "choosing" ? (
                  <Choices
                    ideas={phase.ideas}
                    idea={idea}
                    setIdea={setIdea}
                    ownWords={ownWords}
                    setOwnWords={setOwnWords}
                    style={style}
                    setStyle={setStyle}
                    duration={duration}
                    setDuration={setDuration}
                    onMake={make}
                    onReset={reset}
                  />
                ) : phase.k === "making" ? (
                  <div>
                    <p className="font-display text-3xl italic">Making your video…</p>
                    <p className="mt-4 text-[15px] leading-relaxed text-stone">
                      This usually takes one to two minutes. You can stay here; it will appear on the left when it&apos;s
                      ready.
                    </p>
                    <p className="mt-6 border-t border-rule pt-4 text-sm">
                      {phase.status.state === "waiting"
                        ? phase.status.position > 0
                          ? `Waiting in line: ${phase.status.position} ahead of you.`
                          : "Waiting to start…"
                        : "Bringing your picture to life…"}
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="font-display text-3xl italic">Your video is ready.</p>
                    <p className="mt-4 text-sm text-stone">
                      {duration} seconds · made from {KIND_WORDS[phase.ideas.kind]} of {phase.ideas.subject.toLowerCase()}
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                      <a
                        href={phase.videoUrl}
                        download="video.mp4"
                        onClick={onDownload(phase.videoUrl, "video")}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 bg-crimson px-5 py-3 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
                      >
                        <Download className="size-4" /> Download
                      </a>
                      <button
                        type="button"
                        onClick={() => setPhase({ k: "choosing", src: phase.src, ideas: phase.ideas })}
                        className="flex items-center gap-2 border border-ivory/40 px-5 py-3 text-[13px] tracking-[0.08em] uppercase hover:border-ivory"
                      >
                        <Shuffle className="size-4" /> Try another movement
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          reuse({ kind: "video", url: phase.videoUrl, mimeType: "video/mp4", name: "video.mp4" });
                          router.push("/");
                        }}
                        className="flex items-center gap-2 px-3 py-3 text-[13px] text-stone hover:text-ivory"
                      >
                        <MessageSquare className="size-4" /> Use in a chat
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Left column: the picture, then the progress, then the finished video. */
function Screen({ phase, duration }: { phase: Exclude<Phase, { k: "idle" }>; duration: 5 | 10 }) {
  if (phase.k === "done") {
    return (
      <video
        src={phase.videoUrl}
        poster={phase.src.preview}
        autoPlay
        loop
        muted
        playsInline
        controls
        className="w-full bg-ink-2"
        style={{ aspectRatio: `${phase.src.width} / ${phase.src.height}` }}
      />
    );
  }
  const preview = phase.k === "uploading" ? phase.preview : phase.src.preview;
  const aspect = phase.k === "uploading" ? "4 / 5" : `${phase.src.width} / ${phase.src.height}`;
  return (
    <div className="relative overflow-hidden bg-ink-2" style={{ aspectRatio: aspect }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={preview}
        alt="Your picture"
        className={clsx(
          "absolute inset-0 size-full object-contain transition-[opacity,filter] duration-700",
          phase.k === "making" && "opacity-40 blur-[2px]",
        )}
      />
      {(phase.k === "uploading" || phase.k === "reading") && <div aria-hidden className="enhance-scan absolute inset-x-0 h-24" />}
      {phase.k === "making" && <MakingOverlay phase={phase} duration={duration} />}
    </div>
  );
}

function MakingOverlay({ phase, duration }: { phase: Extract<Phase, { k: "making" }>; duration: 5 | 10 }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  // Estimate: ~90 s for a 5-second clip, ~150 s for 10 seconds. Never claims 100%.
  const expected = duration === 10 ? 150 : 90;
  const elapsed = (now - phase.startedAt) / 1000;
  const waiting = phase.status.state === "waiting";
  const pct = waiting
    ? Math.min(5, Math.floor(elapsed))
    : Math.min(97, Math.floor(97 * (1 - Math.exp((-2.2 * elapsed) / expected))));
  return (
    <div role="progressbar" aria-label="Making your video" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="absolute inset-0 grid place-items-center">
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
        <p className="mt-2 text-sm">{waiting ? "Waiting in line" : "Making your video"}</p>
      </div>
    </div>
  );
}

function Choices(props: {
  ideas: AnimateIdeas;
  idea: number;
  setIdea: (n: number) => void;
  ownWords: string;
  setOwnWords: (s: string) => void;
  style: AnimateStyle;
  setStyle: (s: AnimateStyle) => void;
  duration: 5 | 10;
  setDuration: (d: 5 | 10) => void;
  onMake: () => void;
  onReset: () => void;
}) {
  const { ideas } = props;
  const chip = (on: boolean) =>
    clsx(
      "border px-3 py-2 text-left text-[13px] transition-colors",
      on ? "border-ivory bg-ivory text-ink" : "border-rule text-ivory/85 hover:border-ivory/60",
    );
  return (
    <div>
      <p className="text-xs tracking-[0.15em] text-stone uppercase">What we see</p>
      <p className="mt-2 font-display text-2xl leading-snug">
        {cap(KIND_WORDS[ideas.kind])}: {ideas.subject.replace(/\.$/, "").toLowerCase()}.
      </p>

      <div className="mt-10 border-b border-rule">
        <fieldset className="border-t border-rule py-6">
          <legend className="flex gap-3 text-[17px]">
            <span className="font-display text-gold italic">01</span> How should it move?
          </legend>
          <p className="mt-1 pl-8 text-sm text-stone">Here are some ideas for your picture. Pick one, or write your own.</p>
          <div className="mt-4 grid gap-2 pl-8 sm:grid-cols-2">
            {ideas.ideas.map((it, i) => (
              <button key={it.label} type="button" aria-pressed={props.idea === i} title={it.prompt} onClick={() => props.setIdea(i)} className={chip(props.idea === i)}>
                {it.label}
                {i === 0 && <span className={props.idea === i ? "text-ink/60" : "text-gold"}> · our pick</span>}
              </button>
            ))}
            <button type="button" aria-pressed={props.idea === -1} onClick={() => props.setIdea(-1)} className={chip(props.idea === -1)}>
              I&apos;ll write my own
            </button>
          </div>
          {props.idea === -1 && (
            <textarea
              autoFocus
              value={props.ownWords}
              onChange={(e) => props.setOwnWords(e.target.value)}
              rows={2}
              placeholder="e.g. she laughs and the wind blows her hair, the camera slowly comes closer"
              className="mt-3 ml-8 w-[calc(100%-2rem)] resize-none border border-rule bg-transparent px-3 py-2 text-sm text-ivory placeholder:text-stone/70 focus:border-ivory/60 focus:outline-none"
            />
          )}
        </fieldset>

        <fieldset className="border-t border-rule py-6">
          <legend className="flex gap-3 text-[17px]">
            <span className="font-display text-gold italic">02</span> What should it look like?
          </legend>
          <div className="mt-4 grid gap-2 pl-8 sm:grid-cols-2">
            {STYLES.map((s) => (
              <button key={s.id} type="button" aria-pressed={props.style === s.id} onClick={() => props.setStyle(s.id)} className={chip(props.style === s.id)}>
                <span className="block">{s.label}</span>
                <span className={clsx("block text-xs", props.style === s.id ? "text-ink/60" : "text-stone")}>{s.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="border-t border-rule py-6">
          <legend className="flex gap-3 text-[17px]">
            <span className="font-display text-gold italic">03</span> How long?
          </legend>
          <div className="mt-4 flex gap-2 pl-8">
            {([5, 10] as const).map((d) => (
              <button key={d} type="button" aria-pressed={props.duration === d} onClick={() => props.setDuration(d)} className={chip(props.duration === d)}>
                {d} seconds
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={props.onMake}
          className="group inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
        >
          Make my video
          <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
        </button>
        <button type="button" onClick={props.onReset} className="text-[13px] text-stone hover:text-ivory">
          Use a different picture
        </button>
      </div>
      <p className="mt-4 text-xs text-stone">Takes about 1–2 minutes. Uses your fal credit.</p>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
