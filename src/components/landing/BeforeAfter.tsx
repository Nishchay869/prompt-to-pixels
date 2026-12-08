"use client";

import { useState } from "react";
import { Photo } from "./primitives";
import { photos } from "./content";

type Shot = { src: string; alt: string };

/**
 * Drag-to-compare: the original against the finished image. Defaults to the
 * landing-page pair; the Enhance studio passes its own. Keyboard accessible
 * through the underlying range input.
 */
export function BeforeAfter({
  before = { src: photos.before.src, alt: photos.before.alt },
  after = { src: photos.after.src, alt: photos.after.alt },
  label = "Knit sweater and wide-leg trousers",
  aspect = "4 / 5",
  labels = ["Before", "After"],
  beforeBg = "bg-white",
}: {
  before?: Shot;
  after?: Shot;
  label?: string;
  /** CSS aspect-ratio of the frame. */
  aspect?: string;
  labels?: [string, string];
  beforeBg?: string;
}) {
  const [pos, setPos] = useState(50);
  return (
    <div className="relative select-none" style={{ aspectRatio: aspect }}>
      <Photo src={after.src} hint={after.alt} alt={after.alt} className="absolute! inset-0" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Photo src={before.src} hint={before.alt} alt={before.alt} className={`absolute! inset-0 ${beforeBg}`} />
      </div>
      <span className="absolute top-3 left-3 text-[10px] tracking-[0.2em] text-ivory/80 uppercase mix-blend-difference">
        {labels[0]}
      </span>
      <span className="absolute top-3 right-3 text-[10px] tracking-[0.2em] text-ivory/80 uppercase mix-blend-difference">
        {labels[1]}
      </span>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ivory" style={{ left: `${pos}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-ivory bg-ink/70 text-xs text-ivory backdrop-blur">
          ↔
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label={`Compare ${label}: before versus after`}
        // pan-y: a vertical swipe over the photo still scrolls the page on phones.
        style={{ touchAction: "pan-y" }}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}
