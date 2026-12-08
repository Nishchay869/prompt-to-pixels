/**
 * OpenUI follow-up suggestions: the spec both sides share.
 *
 * After a reply, a small language model writes OpenUI Lang that uses these two
 * components, for example:
 *
 *   root = FollowUps([a, b, c])
 *   a = Suggestion("Animate it", @ToAssistant("Animate this image into a 5 second video"))
 *
 * The server builds the model's instructions from this spec
 * (`library.prompt()`) and checks its output with OpenUI's parser; the client
 * renders it with OpenUI's <Renderer>. A click fires the button's
 * `@ToAssistant` action, which the chat sends as the next message.
 *
 * No React here, so the server can import it.
 */
import { action } from "@openuidev/lang-core";
import { z } from "zod/v4";

export const FOLLOWUP_ROOT = "FollowUps";

export const suggestionSpec = {
  name: "Suggestion",
  description:
    "One tappable next step. label: 2-5 words shown on the button. action: @ToAssistant(\"the full request\"), the exact instruction the assistant should carry out when the user taps it.",
  props: z.object({
    label: z.string().describe("Short button text, 2-5 words"),
    action: action().describe('@ToAssistant("a complete, specific instruction")'),
  }),
};

export const followUpsDescription = "Root: a row of 3 or 4 next-step suggestions after a reply.";

export const FOLLOWUP_PROMPT = {
  preamble:
    "You suggest what the user could do next after an AI creative assistant replied (it makes images, video, audio and 3D). Reply with OpenUI Lang only: no prose, no code fences.",
  additionalRules: [
    "Write exactly 3 or 4 Suggestion buttons, best first.",
    "Each @ToAssistant message is a complete instruction the assistant can run as is, about the result it just made (it is attached automatically). Never ask the user a question.",
    "Make them useful and different: e.g. a variation, a style or format change, a new use (video, ad, social post), a fix.",
    "Labels are 2-5 plain words. Messages are one sentence, under 30 words.",
    "If the assistant asked the user a question, suggest likely answers as the messages.",
  ],
  examples: [
    [
      "root = FollowUps([s1, s2, s3])",
      's1 = Suggestion("Animate it", @ToAssistant("Animate this image into a 5 second video with gentle camera movement"))',
      's2 = Suggestion("Try golden hour", @ToAssistant("Make the same image again in warm golden-hour light"))',
      's3 = Suggestion("Make a 9:16 ad", @ToAssistant("Turn this into a vertical 9:16 social ad with space for a headline"))',
    ].join("\n"),
  ],
};

/** Escape a string for an OpenUI Lang string literal. */
const lit = (s: string) => JSON.stringify(s);

/** Build the OpenUI Lang for a fixed list of suggestions. */
export function followUpProgram(items: Array<{ label: string; message: string }>) {
  const ids = items.map((_, i) => `s${i + 1}`);
  return [
    `root = ${FOLLOWUP_ROOT}([${ids.join(", ")}])`,
    ...items.map((it, i) => `${ids[i]} = Suggestion(${lit(it.label)}, @ToAssistant(${lit(it.message)}))`),
  ].join("\n");
}

/** Sensible suggestions when the model can't be reached, by what was made. */
export function defaultFollowUps(kinds: string[]): Array<{ label: string; message: string }> {
  if (kinds.includes("image")) {
    return [
      { label: "Animate it", message: "Animate this image into a 5 second video with gentle camera movement" },
      { label: "Make variations", message: "Make 3 variations of this image with different compositions" },
      { label: "Change the style", message: "Recreate this image in a bold editorial magazine style" },
      { label: "Make a 9:16 ad", message: "Turn this into a vertical 9:16 social ad with space for a headline" },
    ];
  }
  if (kinds.includes("video")) {
    return [
      { label: "Add music", message: "Make a short music track that fits this video" },
      { label: "Make it longer", message: "Make a longer version of this video with the same style" },
      { label: "Try another look", message: "Make this video again with a cinematic film look" },
    ];
  }
  if (kinds.includes("audio")) {
    return [
      { label: "Another version", message: "Make another version of this audio with a different mood" },
      { label: "Make it shorter", message: "Make a 15 second version of this audio" },
      { label: "Add visuals", message: "Make an image that matches the mood of this audio" },
    ];
  }
  return [
    { label: "Make an image", message: "Make an image based on this" },
    { label: "Make a short video", message: "Make a 5 second video based on this" },
    { label: "Try another idea", message: "Suggest and make a different creative take on this" },
  ];
}
