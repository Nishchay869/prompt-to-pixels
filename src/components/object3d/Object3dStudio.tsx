"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { Download, Menu, RotateCcw } from "lucide-react";
import { useStudio } from "@/components/StudioProvider";
import { BackHome, ImageModelSelect, useImageModel } from "@/components/studio/shared";
import { Spiral } from "@/components/ui/Spiral";
import type { Object3dIdeas, Object3dStatus } from "@/lib/object3d-types";
import { TurntableRecorder } from "./TurntableRecorder";
import { onDownload } from "@/lib/download";

type Phase =
  | { k: "idle" }
  | { k: "thinking"; idea: string }
  | { k: "choosing"; idea: string; ideas: Object3dIdeas }
  | { k: "drawing"; idea: string; ideas: Object3dIdeas }
  | { k: "review"; idea: string; ideas: Object3dIdeas; imageUrl: string }
  | { k: "building"; idea: string; ideas: Object3dIdeas; imageUrl: string; requestId: string; startedAt: number; status: Object3dStatus }
  | { k: "ready"; idea: string; ideas: Object3dIdeas; imageUrl: string; glbUrl: string };

const EXAMPLES = [
  "A ceramic coffee mug shaped like a sleeping cat",
  "A retro robot toy with round eyes",
  "A luxury perfume bottle with a gold cap",
  "A cute mushroom house",
  "A sneaker made of clouds",
];

/** Expected seconds to build a 3D model, for the progress estimate. */
const BUILD_SECONDS = 120;

/**
 * Idea → 3D object → turntable video, in plain English:
 * type an idea, answer a couple of suggested questions, check the picture,
 * get a 3D model, then record a video of it turning.
 */
export function Object3dStudio() {
  const { setSidebarOpen } = useStudio();
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const [idea, setIdea] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useImageModel("text-to-image", "p2p.object3d.model");

  const think = async (text: string) => {
    const t = text.trim();
    if (t.length < 3) {
      setError("Tell us what object you want, in a few words.");
      return;
    }
    setError(null);
    setIdea(t);
    setPhase({ k: "thinking", idea: t });
    try {
      const res = await fetch("/api/object3d/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: t }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "We couldn't understand that idea.");
      const ideas = data as Object3dIdeas;
      setAnswers(Object.fromEntries(ideas.questions.map((q) => [q.id, 0])));
      setPhase({ k: "choosing", idea: t, ideas });
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't understand that idea.");
      setPhase({ k: "idle" });
    }
  };

  const draw = async () => {
    if (phase.k !== "choosing" && phase.k !== "review") return;
    const { idea: t, ideas } = phase;
    const details = ideas.questions.map((q) => q.options[answers[q.id] ?? 0]?.detail ?? "").filter(Boolean);
    setError(null);
    setPhase({ k: "drawing", idea: t, ideas });
    try {
      const res = await fetch("/api/object3d/concept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: t, details, model }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "We couldn't draw it.");
      setPhase({ k: "review", idea: t, ideas, imageUrl: data.imageUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't draw it.");
      setPhase({ k: "choosing", idea: t, ideas });
    }
  };

  const build = async () => {
    if (phase.k !== "review") return;
    const { idea: t, ideas, imageUrl } = phase;
    const lowPoly = ideas.questions.some((q) => /low.?poly/i.test(q.options[answers[q.id] ?? 0]?.label ?? ""));
    setError(null);
    try {
      const res = await fetch("/api/object3d/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl, lowPoly }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "We couldn't start the 3D model.");
      setPhase({ k: "building", idea: t, ideas, imageUrl, requestId: data.requestId, startedAt: Date.now(), status: { state: "waiting", position: 0 } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't start the 3D model.");
    }
  };

  // Poll the 3D job every 3 seconds.
  const requestId = phase.k === "building" ? phase.requestId : null;
  useEffect(() => {
    if (!requestId) return;
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/object3d/status?id=${encodeURIComponent(requestId)}`);
        const s = (await res.json()) as Object3dStatus & { error?: string };
        if (stop) return;
        if (!res.ok) throw new Error(s.error ?? "Lost track of the 3D model.");
        if (s.state === "failed") setError(s.message);
        setPhase((p) => {
          if (p.k !== "building" || p.requestId !== requestId) return p;
          if (s.state === "done") return { k: "ready", idea: p.idea, ideas: p.ideas, imageUrl: p.imageUrl, glbUrl: s.glbUrl };
          if (s.state === "failed") return { k: "review", idea: p.idea, ideas: p.ideas, imageUrl: p.imageUrl };
          return { ...p, status: s };
        });
      } catch (e) {
        if (!stop) console.warn("[object3d] status", e);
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

  const step = { idle: 1, thinking: 1, choosing: 1, drawing: 2, review: 2, building: 3, ready: 4 }[phase.k];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-ink text-ivory">
      <header className="flex h-14 items-center gap-2 border-b border-rule px-3 md:px-5">
        <button onClick={() => setSidebarOpen(true)} className="p-1.5 text-stone hover:text-ivory md:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <BackHome />
        <span aria-hidden className="h-4 w-px bg-rule" />
        <h1 className="text-sm">3D object video</h1>
        {phase.k !== "idle" && (
          <button onClick={reset} className="ml-auto flex items-center gap-1.5 text-[13px] text-stone hover:text-ivory">
            <RotateCcw className="size-3.5" /> New idea
          </button>
        )}
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex items-center gap-4 border-t border-rule pt-4 text-[11px] tracking-[0.2em] text-stone uppercase">
          <span className="font-display text-sm tracking-normal text-gold normal-case italic">Studio</span>
          <span>3D object video</span>
        </div>
        <h2 className="mt-8 max-w-3xl font-display text-[2.6rem] leading-[1.02] text-balance sm:text-[3.6rem]">
          Say your idea. <em className="text-ivory/85 italic">See it turn in 3D.</em>
        </h2>
        <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-stone">
          Describe any object. We help you shape the idea, draw it, build a real 3D model, and make a video of it
          turning round. No 3D skills needed.
        </p>
        <ol className="mt-8 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {["Say your idea", "Check the picture", "Build the 3D model", "Make the video"].map((t, i) => (
            <li key={t} className={clsx("flex items-baseline gap-2", i + 1 === step ? "text-ivory" : "text-stone")}>
              <span className={clsx("font-display italic", i + 1 <= step ? "text-gold" : "text-stone")}>{i + 1}</span> {t}
            </li>
          ))}
        </ol>

        {error && (
          <p role="alert" className="mt-8 border-l-2 border-danger/70 pl-3 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="mt-12">
          {phase.k === "idle" || phase.k === "thinking" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void think(idea);
              }}
              className="max-w-3xl"
            >
              <label htmlFor="idea" className="font-display text-2xl italic">
                What object do you want?
              </label>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <input
                  id="idea"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  disabled={phase.k === "thinking"}
                  placeholder="e.g. a ceramic coffee mug shaped like a sleeping cat"
                  className="min-w-0 flex-1 border border-ivory/25 bg-ink-2 px-4 py-3.5 text-[15px] text-ivory placeholder:text-stone/70 focus:border-ivory/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={phase.k === "thinking"}
                  className="bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-60"
                >
                  {phase.k === "thinking" ? "Thinking…" : "Next →"}
                </button>
              </div>
              <p className="mt-6 text-xs tracking-[0.15em] text-stone uppercase">Or try one of these</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    disabled={phase.k === "thinking"}
                    onClick={() => void think(ex)}
                    className="border border-rule px-3 py-1.5 text-[13px] text-ivory/80 hover:border-ivory/60"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </form>
          ) : phase.k === "choosing" || phase.k === "drawing" ? (
            <div className="max-w-3xl">
              <p className="text-xs tracking-[0.15em] text-stone uppercase">Your idea</p>
              <p className="mt-2 font-display text-2xl leading-snug">{phase.ideas.understood}</p>

              <div className="mt-10 border-b border-rule">
                {phase.ideas.questions.map((q, qi) => (
                  <fieldset key={q.id} className="border-t border-rule py-6">
                    <legend className="flex gap-3 text-[17px]">
                      <span className="font-display text-gold italic">{String(qi + 1).padStart(2, "0")}</span>
                      {q.question}
                    </legend>
                    <div className="mt-4 flex flex-wrap gap-2 pl-8">
                      {q.options.map((o, oi) => {
                        const on = (answers[q.id] ?? 0) === oi;
                        return (
                          <button
                            key={o.label}
                            type="button"
                            disabled={phase.k === "drawing"}
                            aria-pressed={on}
                            onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                            className={clsx(
                              "border px-3 py-1.5 text-[13px] transition-colors",
                              on ? "border-ivory bg-ivory text-ink" : "border-rule text-ivory/85 hover:border-ivory/60",
                            )}
                          >
                            {o.label}
                            {oi === 0 && <span className={on ? "text-ink/60" : "text-gold"}> · suggested</span>}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>

              {phase.ideas.twists.length > 0 && (
                <div className="mt-8">
                  <p className="text-xs tracking-[0.15em] text-stone uppercase">Or try a twist on your idea</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {phase.ideas.twists.map((t) => (
                      <button
                        key={t}
                        type="button"
                        disabled={phase.k === "drawing"}
                        onClick={() => void think(t)}
                        className="border border-dashed border-ivory/30 px-3 py-1.5 text-[13px] text-ivory/80 hover:border-ivory/70"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <ImageModelSelect
                kind="text-to-image"
                value={model}
                onChange={setModel}
                disabled={phase.k === "drawing"}
                className="mt-10"
              />

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={phase.k === "drawing"}
                  onClick={draw}
                  className="bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-60"
                >
                  {phase.k === "drawing" ? "Drawing it…" : "Draw it →"}
                </button>
                <span className="text-xs text-stone">First we draw a picture, so you can check it before we build in 3D.</span>
              </div>
            </div>
          ) : phase.k === "review" ? (
            <div className="grid gap-10 lg:grid-cols-12">
              <figure className="lg:col-span-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={phase.imageUrl} alt={phase.ideas.title} className="aspect-square w-full bg-ink-2 object-contain" />
                <figcaption className="mt-3 flex items-center justify-between gap-4 text-xs text-stone">
                  The picture we&apos;ll build the 3D model from.
                  <a
                    href={phase.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    download
                    onClick={onDownload(phase.imageUrl, phase.ideas.title)}
                    className="flex shrink-0 items-center gap-1.5 text-[13px] text-ivory/80 hover:text-ivory"
                  >
                    <Download className="size-3.5" /> Download picture
                  </a>
                </figcaption>
              </figure>
              <div className="lg:col-span-6">
                <p className="font-display text-3xl italic">Is this what you meant?</p>
                <p className="mt-4 text-[15px] leading-relaxed text-stone">
                  If it looks right, we&apos;ll turn it into a 3D model you can spin around. That takes about two minutes.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <button type="button" onClick={build} className="bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover">
                    Yes, make it 3D →
                  </button>
                  <button type="button" onClick={draw} className="border border-ivory/40 px-5 py-3 text-[13px] tracking-[0.08em] uppercase hover:border-ivory">
                    Draw it again
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase({ k: "choosing", idea: phase.idea, ideas: phase.ideas })}
                    className="px-3 py-3 text-[13px] text-stone hover:text-ivory"
                  >
                    Change my answers
                  </button>
                </div>
              </div>
            </div>
          ) : phase.k === "building" ? (
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="relative aspect-square overflow-hidden bg-ink-2 lg:col-span-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={phase.imageUrl} alt="" className="absolute inset-0 size-full object-contain opacity-35 blur-[2px]" />
                <BuildProgress phase={phase} />
              </div>
              <div className="lg:col-span-6">
                <p className="font-display text-3xl italic">Building your 3D model…</p>
                <p className="mt-4 text-[15px] leading-relaxed text-stone">
                  This usually takes about two minutes. Stay on this page; the model appears here when it&apos;s ready.
                </p>
                <p className="mt-6 border-t border-rule pt-4 text-sm">
                  {phase.status.state === "waiting"
                    ? phase.status.position > 0
                      ? `Waiting in line: ${phase.status.position} ahead of you.`
                      : "Waiting to start…"
                    : "Shaping and painting the model…"}
                </p>
              </div>
            </div>
          ) : (
            <TurntableRecorder glbUrl={phase.glbUrl} title={phase.ideas.title} />
          )}
        </div>
      </div>
    </div>
  );
}

function BuildProgress({ phase }: { phase: Extract<Phase, { k: "building" }> }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const elapsed = (now - phase.startedAt) / 1000;
  const waiting = phase.status.state === "waiting";
  const pct = waiting ? Math.min(5, Math.floor(elapsed)) : Math.min(97, Math.floor(97 * (1 - Math.exp((-2.2 * elapsed) / BUILD_SECONDS))));
  return (
    <div role="progressbar" aria-label="Building the 3D model" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="absolute inset-0 grid place-items-center">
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
        <p className="mt-2 text-sm">{waiting ? "Waiting in line" : "Building in 3D"}</p>
      </div>
    </div>
  );
}
