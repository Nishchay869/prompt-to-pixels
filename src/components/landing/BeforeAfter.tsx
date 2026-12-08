"use client";

import { useState } from "react";
import { Photo } from "./primitives";
import { photos } from "./content";

/**
 * Drag-to-compare: the raw product photo against the finished on-model shot.
 * Keyboard accessible through the underlying range input.
 */
export function BeforeAfter({ label = "Knit sweater and wide-leg trousers" }: { label?: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="relative aspect-[4/5] select-none">
      <Photo {...photos.after} className="absolute! inset-0" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Photo {...photos.before} className="absolute! inset-0 bg-white" />
      </div>
      <span className="absolute top-3 left-3 text-[10px] tracking-[0.2em] text-ivory/80 uppercase mix-blend-difference">Before</span>
      <span className="absolute top-3 right-3 text-[10px] tracking-[0.2em] text-ivory/80 uppercase mix-blend-difference">After</span>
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
        aria-label={`Compare ${label}: product photo versus finished photo`}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}
