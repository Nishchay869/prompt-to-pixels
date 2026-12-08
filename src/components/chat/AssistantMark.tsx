"use client";

import { useEffect, useState } from "react";

/**
 * The assistant's mark: a small sphere of dots in ivory and gold, after the
 * "thinking orb" pattern on 21st.dev. It turns slowly while the assistant is
 * working and rests otherwise. Drawn in SVG, no images; still when the user
 * prefers reduced motion.
 */
const N = 46;
// Site palette (globals.css: --color-gold, --color-ivory).
const GOLD = "#d4af37";
const IVORY = "#efe9df";
/** Evenly spread points on a unit sphere (Fibonacci lattice). */
function spherePoints() {
  const pts: Array<[number, number, number]> = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    pts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
  }
  return pts;
}

const POINTS = spherePoints();

export function AssistantMark({ active = false, size = 28 }: { active?: boolean; size?: number }) {
  const [angle, setAngle] = useState(0.6);

  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      setAngle((a) => a + (now - last) * 0.0009);
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tilt = 0.35; // a slight forward tilt reads as a sphere, not a disc
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);

  const dots = POINTS
    .map(([x, y, z]) => {
      const rx = x * cos + z * sin;
      const rz = -x * sin + z * cos;
      const ty = y * ct - rz * st;
      const tz = y * st + rz * ct;
      return { x: rx, y: ty, z: tz };
    })
    .sort((a, b) => a.z - b.z);

  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center border border-rule bg-ink-2"
      style={{ width: size, height: size }}
    >
      <svg viewBox="-1.25 -1.25 2.5 2.5" width={size - 8} height={size - 8}>
        {dots.map((d, i) => {
          const front = (d.z + 1) / 2; // 0 back … 1 front
          return (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={0.06 + front * 0.07}
              fill={front > 0.72 ? GOLD : IVORY}
              opacity={0.18 + front * 0.82}
            />
          );
        })}
      </svg>
    </span>
  );
}
