/**
 * Shapes the Extend model (Nano Banana 2 Edit) can produce. Shared by the API
 * and the Extend studio so a custom ratio snaps to the same shape in both.
 */
export const EXTEND_RATIOS: ReadonlyArray<readonly [number, number]> = [
  [1, 8], [1, 4], [9, 16], [2, 3], [3, 4], [4, 5], [1, 1],
  [5, 4], [4, 3], [3, 2], [16, 9], [21, 9], [4, 1], [8, 1],
];

/** The ratio strings the model accepts, e.g. "16:9". */
export type ExtendRatio =
  | "1:8" | "1:4" | "9:16" | "2:3" | "3:4" | "4:5" | "1:1"
  | "5:4" | "4:3" | "3:2" | "16:9" | "21:9" | "4:1" | "8:1";

export type Anchor = "center" | "top" | "bottom" | "left" | "right";
export const ANCHORS: Anchor[] = ["center", "top", "bottom", "left", "right"];

/** The supported shape closest to w:h (compared on a log scale). */
export function nearestRatio(w: number, h: number): readonly [number, number] {
  const target = Math.log(w / h);
  let best = EXTEND_RATIOS[6];
  for (const r of EXTEND_RATIOS) {
    if (Math.abs(Math.log(r[0] / r[1]) - target) < Math.abs(Math.log(best[0] / best[1]) - target)) best = r;
  }
  return best;
}
