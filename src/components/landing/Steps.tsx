"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { Headline, Photo, SectionMark } from "./primitives";
import { contactSheet, stepPhotos, steps } from "./content";

const STEP_MS = 6500;

/**
 * Five steps as a numbered index with a photo that follows the active step.
 * Click or hover a step to hold it; otherwise it advances on its own.
 * (Interaction pattern after 21st.dev "Steps", adit-firdaus.)
 */
export function Steps() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % steps.length), STEP_MS);
    return () => clearTimeout(id);
  }, [active, paused]);

  return (
    <section id="how-it-works" className="scroll-mt-20">
      <SectionMark n="01" label="How it works" />
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Headline italic="in five steps.">From hanger to campaign</Headline>
          <ol
            className="mt-12 border-b border-rule"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            {steps.map((s, i) => {
              const on = i === active;
              return (
                <li key={s.title} className="relative border-t border-rule">
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => setActive(i)}
                    className="grid w-full grid-cols-[3rem_1fr] items-baseline py-5 text-left"
                  >
                    <span className={clsx("font-display text-xl italic", on ? "text-crimson-light" : "text-stone")}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <span className={clsx("block text-lg transition-colors", on ? "text-ivory" : "text-ivory/55 hover:text-ivory/80")}>
                        {s.title}
                      </span>
                      <span
                        className={clsx(
                          "grid transition-[grid-template-rows] duration-500",
                          on ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                        )}
                      >
                        <span className="overflow-hidden">
                          <span className="block max-w-md pt-2 text-[15px] leading-relaxed text-stone">{s.body}</span>
                        </span>
                      </span>
                    </span>
                  </button>
                  {on && (
                    <span aria-hidden className="absolute -top-px left-0 h-px w-full">
                      <span
                        key={`${active}-${paused}`}
                        className="step-progress block h-full bg-crimson"
                        style={{ animationDuration: `${STEP_MS}ms`, animationPlayState: paused ? "paused" : "running" }}
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <div className="relative aspect-[4/5] lg:sticky lg:top-24">
            {stepPhotos.map((p, i) => {
              const layer = clsx(
                "absolute! inset-0 transition-opacity duration-700",
                i === active ? "opacity-100" : "pointer-events-none opacity-0",
              );
              return p === "contact-sheet" ? (
                // Step 4: a contact sheet of frames from one run.
                <div key={p} className={clsx(layer, "grid grid-cols-2 gap-1.5 bg-ink")}>
                  {contactSheet.map((c, j) => (
                    <div key={c.src} className="relative">
                      <Photo {...c} className="absolute! inset-0" />
                      <span className="absolute bottom-1.5 left-2 font-display text-xs text-ivory/90 italic">
                        {String(j + 1).padStart(2, "0")}
                      </span>
                      {j === 3 && (
                        <span aria-hidden className="absolute inset-1.5 border border-ivory/80" />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <Photo key={p.src} {...p} className={layer} />
              );
            })}
            <p className="absolute -bottom-7 left-0 text-xs text-stone">
              <span className="font-display italic">Fig. {active + 1}</span> · {steps[active].title}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
