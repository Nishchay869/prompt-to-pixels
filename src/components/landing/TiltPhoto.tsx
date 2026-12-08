"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { Photo } from "./primitives";

/**
 * A photo that reads as a physical print floating in 3D space:
 * - tilts toward the pointer (perspective rotateX/rotateY),
 * - a glare highlight follows the pointer like light on glossy paper,
 * - the gold frame sits further back (translateZ), so it parallaxes,
 * - a soft shadow shifts the opposite way,
 * - with no pointer (or on touch), a slow idle sway keeps the depth visible.
 */
export function TiltPhoto({
  src,
  hint,
  alt,
  className,
  imgClassName,
  priority,
  maxTilt = 9,
}: {
  src: string;
  hint: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  /** Max rotation in degrees at the edges. */
  maxTilt?: number;
}) {
  const stage = useRef<HTMLDivElement>(null);
  // Pointer position within the photo, -1..1 on each axis; null = idle.
  const [p, setP] = useState<{ x: number; y: number } | null>(null);

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = stage.current?.getBoundingClientRect();
    if (!r) return;
    setP({
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: ((e.clientY - r.top) / r.height) * 2 - 1,
    });
  };

  const rx = p ? -p.y * maxTilt : 0;
  const ry = p ? p.x * maxTilt : 0;

  return (
    <div
      ref={stage}
      onPointerMove={onMove}
      onPointerLeave={() => setP(null)}
      className={clsx("tilt-stage relative", className)}
      style={{ perspective: "1100px" }}
    >
      {/* Shadow on the "wall": moves opposite to the tilt. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[6%] -bottom-6 h-10 rounded-[50%] bg-black/60 blur-2xl transition-transform duration-300 ease-out"
        style={{ transform: `translate(${-ry * 2}px, ${rx * 1.2}px)` }}
      />
      <div
        className={clsx(
          "relative [transform-style:preserve-3d] transition-transform ease-out",
          p ? "duration-150" : "tilt-idle duration-700",
        )}
        style={p ? { transform: `rotateX(${rx}deg) rotateY(${ry}deg)` } : undefined}
      >
        {/* Gold frame, set back in depth so it parallaxes behind the print. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 border border-gold/55"
          style={{ transform: "translate3d(20px, 20px, -60px)" }}
        />
        {/* The print: slight lift, edge highlight and a deep layered shadow. */}
        <div
          className="relative shadow-[0_2px_0_rgb(255_255_255/0.06)_inset,0_30px_60px_-20px_rgb(0_0_0/0.75),0_12px_24px_-12px_rgb(0_0_0/0.6)]"
          style={{ transform: "translateZ(30px)" }}
        >
          <Photo src={src} hint={hint} alt={alt} priority={priority} imgClassName={imgClassName} className="aspect-[4/5]" />
          {/* Glare: a soft light spot that follows the pointer. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: p ? 1 : 0,
              background: p
                ? `radial-gradient(60% 50% at ${(p.x + 1) * 50}% ${(p.y + 1) * 50}%, rgb(255 250 235 / 0.22), transparent 70%)`
                : undefined,
              mixBlendMode: "soft-light",
            }}
          />
          {/* Thin bevel so the print has an edge. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 ring-1 ring-white/10 ring-inset" />
        </div>
      </div>
    </div>
  );
}
