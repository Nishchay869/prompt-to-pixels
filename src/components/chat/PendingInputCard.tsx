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
      const result = toAnswer(request, event.formState);
      if (typeof result === "string") setError(result);
      else void submit(result);
    }
  }

  if (!open) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-panel-2/50 px-3 py-2 text-sm text-muted">
        <CheckCircle2 className="size-4 shrink-0 text-ok" />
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
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
