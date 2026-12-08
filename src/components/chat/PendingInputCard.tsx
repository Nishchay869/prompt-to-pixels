"use client";

import { useMemo, useState } from "react";
import { Renderer, type ActionEvent } from "@openuidev/react-lang";
import { CheckCircle2 } from "lucide-react";
import { agentInputLibrary, FormBusyContext } from "@/components/openui/library";
import { toAnswer, toProgram } from "@/components/openui/program";
import type { AgentAnswer, AgentInputRequestItem } from "@/lib/types";

interface Props {
  request: AgentInputRequestItem;
  /** False when this request is not the one the agent is waiting on. */
  active: boolean;
  onAnswer: (answer: AgentAnswer) => Promise<void>;
}

/**
 * The agent's question or approval, rendered as an OpenUI form: the pending
 * input is converted to OpenUI Lang and drawn by OpenUI's <Renderer> with our
 * component library (src/components/openui).
 */
export function PendingInputCard({ request, active, onAnswer }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const program = useMemo(() => toProgram(request, agentInputLibrary), [request]);

  const open = active && request.status === "pending";

  async function submit(answer: AgentAnswer) {
    setBusy(true);
    setError(null);
    try {
      await onAnswer(answer);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  function onAction(event: ActionEvent) {
    if (busy) return;
    if (event.type === "approval") {
      const decision = event.params.decision === "reject" ? "reject" : "approve";
      void submit({ kind: "approval", decision });
      return;
    }
    if (event.type === "submit_answers") {
      const p = event.params.pick as { field?: unknown; id?: unknown } | undefined;
      const pick = p && typeof p.field === "string" && typeof p.id === "string" ? { field: p.field, id: p.id } : undefined;
      const result = toAnswer(request, event.formState, pick);
      if (typeof result !== "string") void submit(result);
      // A tap with questions still open just waits for the rest.
      else if (!pick) setError(result);
    }
  }

  if (!open) {
    return (
      <div className="flex items-center gap-2 border-l border-gold/50 py-1 pl-3 text-[13px] text-stone">
        <CheckCircle2 className="size-3.5 shrink-0 text-gold" />
        <span className="truncate">
          {request.kind === "approval" ? "Approval" : "Question"}{" "}
          {request.status === "pending" ? "skipped" : request.status}
          {request.kind === "clarification" && request.questions[0] && (
            <span className="opacity-70">: {request.questions[0].text}</span>
          )}
        </span>
      </div>
    );
  }

  return (
    <div data-openui-form>
      <FormBusyContext.Provider value={busy}>
        <Renderer
          response={program}
          library={agentInputLibrary}
          isStreaming={false}
          onAction={onAction}
          onError={(errs) => {
            if (errs.length) console.warn("[openui]", errs);
          }}
        />
      </FormBusyContext.Provider>
      {error && <p className="mt-2 text-xs text-crimson-light">{error}</p>}
    </div>
  );
}
