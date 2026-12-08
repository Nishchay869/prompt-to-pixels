"use client";

import clsx from "clsx";

/**
 * Spiral loader — adapted from 21st.dev "Spiral" by loading-ui
 * (https://21st.dev/@loading-ui/components/spiral).
 *
 * Differences from the original:
 *  - dots sit on an Archimedean spiral (radius grows with angle) instead of a
 *    single circle, and the whole figure slowly rotates;
 *  - the pulse is pure CSS (`spiral-dot` keyframes in globals.css), so no
 *    `motion` dependency is needed;
 *  - optional `progress` (0–100) lights dots from the centre outwards, so the
 *    spiral doubles as a progress indicator.
 */
export function Spiral({
  dots = 28,
  turns = 2.25,
  innerRadius = 8,
  outerRadius = 46,
  duration = 2.4,
  progress,
  className,
}: {
  dots?: number;
  turns?: number;
  /** Radii are % of the box. */
  innerRadius?: number;
  outerRadius?: number;
  /** Seconds for one pulse to travel the full spiral. */
  duration?: number;
  /** 0–100. Dots up to this fraction of the spiral render in the accent colour. */
  progress?: number;
  className?: string;
}) {
  const lit = progress == null ? dots : Math.round((progress / 100) * dots);
  return (
    <span aria-hidden="true" className={clsx("spiral-spin relative inline-block", className)}>
      {Array.from({ length: dots }, (_, i) => {
        const t = i / (dots - 1);
        const angle = t * turns * 2 * Math.PI - Math.PI / 2;
        const r = innerRadius + (outerRadius - innerRadius) * t;
        const size = 2.2 + 3.4 * t; // dots grow toward the outside
        const on = i < lit;
        return (
          <span
            key={i}
            className={clsx(
              "spiral-dot absolute rounded-full transition-colors duration-500",
              on ? "bg-accent shadow-[0_0_8px_var(--accent)]" : "bg-muted/40",
            )}
            style={{
              left: `${50 + r * Math.cos(angle)}%`,
              top: `${50 + r * Math.sin(angle)}%`,
              width: `${size}%`,
              height: `${size}%`,
              translate: "-50% -50%",
              animationDuration: `${duration}s`,
              animationDelay: `${-(1 - t) * duration}s`,
            }}
          />
        );
      })}
    </span>
  );
}

export default Spiral;
