/** Shared between the Animate API routes and the Animate studio UI. */

export type AnimateStyle = "keep" | "cinematic" | "anime" | "dreamy";

export interface AnimateIdeas {
  kind: "photo" | "anime" | "illustration" | "product";
  /** What the picture shows, in plain words. */
  subject: string;
  ideas: Array<{ label: string; prompt: string }>;
}

export interface AnimateStart {
  requestId: string;
}

export type AnimateStatus =
  | { state: "waiting"; position: number }
  | { state: "working" }
  | { state: "done"; videoUrl: string }
  | { state: "failed"; message: string };
