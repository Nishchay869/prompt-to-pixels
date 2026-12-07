"use client";

/**
 * OpenUI component library for the agent's questions and approvals.
 *
 * fal's Agent SDK returns pending inputs as structured JSON. We turn each one
 * into an OpenUI element tree, serialise it to OpenUI Lang with
 * `jsonToOpenUI`, and render it with OpenUI's <Renderer>. Field values live
 * in OpenUI's form state; submit buttons fire OpenUI actions whose
 * `formState` we convert back into an AgentAnswer.
 */

import { createContext, useContext, type ReactNode } from "react";
import {
  createLibrary,
  defineComponent,
  FormNameContext,
  useFormName,
  useIsStreaming,
  useRenderNode,
  useStateField,
  useTriggerAction,
} from "@openuidev/react-lang";
import { z } from "zod/v4";
import clsx from "clsx";
import { Check, HelpCircle, Loader2, ShieldCheck, X } from "lucide-react";

/** Lets the host disable inputs while an answer is being submitted. */
export const FormBusyContext = createContext(false);

function useBusy() {
  const submitting = useContext(FormBusyContext);
  const streaming = useIsStreaming();
  return submitting || streaming;
}

const optionSchema = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string().optional(),
});

// ---------------------------------------------------------------------------

export const ChoiceField = defineComponent({
  name: "ChoiceField",
  description:
    "A question with tappable options. multiple=true allows several picks; allowText adds a free-text box.",
  props: z.object({
    name: z.string().describe("Form field name; the question id"),
    label: z.string().describe("The question text"),
    options: z.array(optionSchema).describe("Selectable options"),
    multiple: z.boolean().describe("Whether several options can be selected"),
    allowText: z.boolean().describe("Whether a free-text answer is allowed"),
  }),
  component: ({ props }) => <ChoiceFieldView {...props} />,
});

function ChoiceFieldView(props: {
  name: string;
  label: string;
  options: Array<{ id: string; label: string; description?: string }>;
  multiple: boolean;
  allowText: boolean;
}) {
  const busy = useBusy();
  const selected = useStateField<string[]>(props.name);
  const text = useStateField<string>(`${props.name}__text`);
  const picked = Array.isArray(selected.value) ? selected.value : [];

  const toggle = (id: string) => {
    if (!props.multiple) selected.setValue(picked[0] === id ? [] : [id]);
    else selected.setValue(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  };

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">
        {props.label}
        {props.multiple && <span className="ml-1 font-normal text-muted">(pick any)</span>}
      </legend>
      {props.options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {props.options.map((o) => {
            const on = picked.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                disabled={busy}
                aria-pressed={on}
                title={o.description}
                onClick={() => toggle(o.id)}
                className={clsx(
                  "rounded-xl border px-3 py-1.5 text-left text-sm transition-colors disabled:opacity-50",
                  on ? "border-accent bg-accent/90 text-accent-fg" : "border-border bg-panel hover:border-accent/60",
                )}
              >
                {o.label}
                {o.description && (
                  <span className={clsx("block text-xs", on ? "opacity-80" : "text-muted")}>{o.description}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {props.allowText && (
        <input
          value={typeof text.value === "string" ? text.value : ""}
          disabled={busy}
          maxLength={2000}
          onChange={(e) => text.setValue(e.target.value)}
          placeholder={props.options.length ? "Or describe it in your own words…" : "Type your answer…"}
          className="w-full rounded-lg border border-border bg-panel px-3 py-2 text-sm outline-none focus:border-accent"
        />
      )}
    </fieldset>
  );
}

// ---------------------------------------------------------------------------

export const SubmitButton = defineComponent({
  name: "SubmitButton",
  description: "Submits the surrounding form.",
  props: z.object({ label: z.string() }),
  component: ({ props }) => <SubmitButtonView label={props.label} />,
});

function SubmitButtonView({ label }: { label: string }) {
  const trigger = useTriggerAction();
  const formName = useFormName();
  const busy = useBusy();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void trigger(label, formName, { type: "submit_answers", params: {} })}
      className="bg-aurora flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium text-accent-fg disabled:opacity-50"
    >
      {busy && <Loader2 className="size-3.5 animate-spin" />}
      {label}
    </button>
  );
}

// ---------------------------------------------------------------------------

export const QuestionForm = defineComponent({
  name: "QuestionForm",
  description: "A form that groups the agent's questions with a submit button.",
  props: z.object({
    name: z.string().describe("Form name; the input request id"),
    prompt: z.string().describe("Intro text shown above the questions"),
    fields: z.array(ChoiceField.ref).describe("The questions"),
    submit: SubmitButton.ref,
  }),
  component: ({ props }) => (
    <QuestionFormView name={props.name} prompt={props.prompt}>
      <FieldList fields={props.fields} />
      <div className="mt-4">
        <RenderOne node={props.submit} />
      </div>
    </QuestionFormView>
  ),
});

function QuestionFormView({ name, prompt, children }: { name: string; prompt: string; children: ReactNode }) {
  return (
    <FormNameContext.Provider value={name}>
      <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/10 to-accent-2/5 p-4">
        {prompt && (
          <div className="mb-3 flex items-start gap-2">
            <HelpCircle className="mt-0.5 size-4 shrink-0 text-accent" />
            <p className="text-sm">{prompt}</p>
          </div>
        )}
        {children}
      </div>
    </FormNameContext.Provider>
  );
}

function FieldList({ fields }: { fields: unknown[] }) {
  const renderNode = useRenderNode();
  return <div className="space-y-4">{fields.map((f, i) => <div key={i}>{renderNode(f)}</div>)}</div>;
}

function RenderOne({ node }: { node: unknown }) {
  const renderNode = useRenderNode();
  return <>{renderNode(node)}</>;
}

// ---------------------------------------------------------------------------

export const ApprovalPanel = defineComponent({
  name: "ApprovalPanel",
  description: "Asks the user to approve or reject a proposed action.",
  props: z.object({
    name: z.string().describe("The input request id"),
    prompt: z.string().describe("What the agent wants to do"),
    canApprove: z.boolean(),
    canReject: z.boolean(),
  }),
  component: ({ props }) => <ApprovalPanelView {...props} />,
});

function ApprovalPanelView(props: { name: string; prompt: string; canApprove: boolean; canReject: boolean }) {
  const trigger = useTriggerAction();
  const busy = useBusy();
  return (
    <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/10 to-accent-2/5 p-4">
      <div className="mb-3 flex items-start gap-2">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" />
        <p className="text-sm">{props.prompt || "Ready to run this. Go ahead?"}</p>
      </div>
      <div className="flex gap-2">
        {props.canApprove && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void trigger("Approve", props.name, { type: "approval", params: { decision: "approve" } })}
            className="bg-aurora flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium text-accent-fg disabled:opacity-50"
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
            Approve
          </button>
        )}
        {props.canReject && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void trigger("Not this", props.name, { type: "approval", params: { decision: "reject" } })}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-1.5 text-sm hover:bg-panel-2 disabled:opacity-50"
          >
            <X className="size-3.5" /> Not this
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export const agentInputLibrary = createLibrary({
  root: "AgentInput",
  components: [
    ChoiceField,
    SubmitButton,
    QuestionForm,
    ApprovalPanel,
    defineComponent({
      name: "AgentInput",
      description: "Root: a single question form or approval panel.",
      props: z.object({ body: z.union([QuestionForm.ref, ApprovalPanel.ref]) }),
      component: ({ props }) => <RenderOne node={props.body} />,
    }),
  ],
});
