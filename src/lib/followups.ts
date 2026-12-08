import "server-only";

import { createLibrary, createParser, defineComponent } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { fal, isMock } from "./fal";
import {
  FOLLOWUP_PROMPT,
  FOLLOWUP_ROOT,
  defaultFollowUps,
  followUpProgram,
  followUpsDescription,
  suggestionSpec,
} from "@/components/openui/followup-spec";

/**
 * Next-step suggestions after a reply, written in OpenUI Lang by a small
 * language model. Same spec as the client renderer (followup-spec.ts); here
 * the components are schema only: the server never renders them.
 */
const Suggestion = defineComponent({ ...suggestionSpec, component: null });
const library = createLibrary({
  root: FOLLOWUP_ROOT,
  components: [
    Suggestion,
    defineComponent({
      name: FOLLOWUP_ROOT,
      description: followUpsDescription,
      props: z.object({ items: z.array(Suggestion.ref).describe("3 or 4 suggestions") }),
      component: null,
    }),
  ],
});

const SYSTEM_PROMPT = library.prompt(FOLLOWUP_PROMPT);
const parser = createParser(library.toJSONSchema(), FOLLOWUP_ROOT);
const TEXT_MODEL = "google/gemini-3.8-flash";

export interface FollowUpContext {
  /** What the user asked for. */
  prompt: string;
  /** The assistant's text reply, if any. */
  reply: string;
  /** Kinds of media the reply produced (image, video, audio, 3d). */
  kinds: string[];
}

/** OpenUI Lang for 3-4 suggestions. Falls back to fixed ones, never throws. */
export async function followUpsFor(ctx: FollowUpContext): Promise<string> {
  const fallback = followUpProgram(defaultFollowUps(ctx.kinds));
  if (isMock()) return fallback;
  try {
    const res = await fal().subscribe("openrouter/router", {
      input: {
        model: TEXT_MODEL,
        system_prompt: SYSTEM_PROMPT,
        prompt: [
          `The user asked: ${ctx.prompt || "(no text, just media)"}`,
          `The assistant made: ${ctx.kinds.length ? ctx.kinds.join(", ") : "no media"}`,
          ctx.reply ? `The assistant said: ${ctx.reply}` : "",
          "Write the follow-up suggestions.",
        ]
          .filter(Boolean)
          .join("\n"),
        temperature: 0.6,
        max_tokens: 500,
      },
    });
    const program = clean(String((res.data as { output?: unknown }).output ?? ""));
    return isValid(program) ? program : fallback;
  } catch (e) {
    console.error("[followups]", e instanceof Error ? e.message : e);
    return fallback;
  }
}

/** Models sometimes wrap the program in a code fence. */
function clean(raw: string) {
  const fenced = raw.match(/```(?:\w+)?\s*([\s\S]*?)```/);
  return (fenced ? fenced[1] : raw).trim();
}

/** A complete FollowUps root with 2-6 valid suggestions and no prop errors. */
function isValid(program: string) {
  if (!program || program.length > 4000) return false;
  const result = parser.parse(program);
  const items = result.root?.typeName === FOLLOWUP_ROOT ? (result.root.props.items as unknown[]) : null;
  return (
    Array.isArray(items) &&
    items.filter(Boolean).length >= 2 &&
    items.length <= 6 &&
    !result.meta.incomplete &&
    result.meta.errors.length === 0
  );
}
