/** Shared between the 3D studio API routes and UI. */

export interface Object3dQuestion {
  id: string;
  question: string;
  options: Array<{ label: string; detail: string }>;
}

export interface Object3dIdeas {
  /** Short name for the object. */
  title: string;
  /** The idea said back in one plain sentence. */
  understood: string;
  questions: Object3dQuestion[];
  /** Creative variations of the idea, in plain words. */
  twists: string[];
}

export interface Object3dConcept {
  imageUrl: string;
  prompt: string;
}

export type Object3dStatus =
  | { state: "waiting"; position: number }
  | { state: "working" }
  | { state: "done"; glbUrl: string }
  | { state: "failed"; message: string };
