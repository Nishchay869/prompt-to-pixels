"use client";

import { useEffect, useState } from "react";
import {
  createLibrary,
  defineComponent,
  Renderer,
  useRenderNode,
  useTriggerAction,
  type ActionEvent,
} from "@openuidev/react-lang";
import { z } from "zod/v4";
import { ArrowUpRight } from "lucide-react";
import { FOLLOWUP_ROOT, followUpsDescription, suggestionSpec } from "./followup-spec";

/**
 * Renders the follow-up suggestions (OpenUI Lang from /api/agent/suggest)
 * with OpenUI's <Renderer>. Each button carries an @ToAssistant action; a
 * click sends its message as the next chat turn.
 */

const Suggestion = defineComponent({
  ...suggestionSpec,
  component: ({ props }) => <SuggestionButton label={props.label} action={props.action} />,
});

function SuggestionButton({ label, action }: { label: string; action: unknown }) {
  const trigger = useTriggerAction();
  return (
    <button
      type="button"
      onClick={() => void trigger(label, undefined, action as Parameters<typeof trigger>[2])}
      className="group inline-flex items-center gap-1.5 rounded-full border border-rule px-3.5 py-1.5 text-[13px] text-ivory/80 transition-colors duration-150 hover:border-ivory/40 hover:text-ivory"
    >
      {label}
      <ArrowUpRight className="size-3 text-stone transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-ivory" />
    </button>
  );
}

const followUpLibrary = createLibrary({
  root: FOLLOWUP_ROOT,
  components: [
    Suggestion,
    defineComponent({
      name: FOLLOWUP_ROOT,
      description: followUpsDescription,
      props: z.object({ items: z.array(Suggestion.ref).describe("3 or 4 suggestions") }),
      component: ({ props }) => <Row items={props.items} />,
    }),
  ],
});

function Row({ items }: { items: unknown[] }) {
  const renderNode = useRenderNode();
  return (
    <div className="border-t border-rule pt-4">
      <p className="mb-3 text-[11px] tracking-[0.16em] text-stone uppercase">Ask a follow-up</p>
      <div className="flex flex-wrap gap-2">
        {items.map((n, i) => (
          <span key={i}>{renderNode(n)}</span>
        ))}
      </div>
    </div>
  );
}

/** One request per reply, shared across re-renders and remounts. */
const cache = new Map<string, Promise<string | null>>();

function load(key: string, body: { prompt: string; reply: string; kinds: string[] }) {
  let p = cache.get(key);
  if (!p) {
    p = fetch("/api/agent/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
      .then(async (r) => (r.ok ? ((await r.json()) as { program?: string }).program ?? null : null))
      .catch(() => null);
    p.then((v) => v === null && cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

export function FollowUpSuggestions({
  messageId,
  prompt,
  reply,
  kinds,
  onSend,
}: {
  /** The reply these are for; suggestions are fetched once per id. */
  messageId: string;
  prompt: string;
  reply: string;
  kinds: string[];
  /** Run this message as the next turn. */
  onSend: (message: string) => void;
}) {
  const [program, setProgram] = useState<{ id: string; text: string | null } | null>(null);
  const kindsKey = kinds.join(",");

  useEffect(() => {
    let cancelled = false;
    void load(messageId, { prompt, reply, kinds: kindsKey ? kindsKey.split(",") : [] }).then(
      (text) => !cancelled && setProgram({ id: messageId, text }),
    );
    return () => {
      cancelled = true;
    };
  }, [messageId, prompt, reply, kindsKey]);

  if (!program || program.id !== messageId || !program.text) return null;

  const onAction = (e: ActionEvent) => {
    if (e.type !== "continue_conversation") return;
    const message = e.humanFriendlyMessage.trim();
    if (message) onSend(message);
  };

  return (
    <div className="pl-10">
      <Renderer response={program.text} library={followUpLibrary} isStreaming={false} onAction={onAction} />
    </div>
  );
}
