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

import { createContext, useContext, useState } from "react";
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
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Loader2,
  PenLine,
  ShieldCheck,
} from "lucide-react";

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
// Question form: one question at a time ("No. 01 of 03"), lettered option
// rows, a free-text "Something else" row. Structure follows the ask-question
// cards on 21st.dev; styling is the site's own editorial palette.

/** Which question is showing, shared by the form and its fields. */
const StepContext = createContext<{ step: number; count: number; go: (i: number) => void }>({
  step: 0,
  count: 1,
  go: () => {},
});
/** This field's position in the form. */
const FieldIndexContext = createContext(0);

const KEYS = "ABCDEFGHIJ";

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
    submitOnPick: z.boolean().optional().describe("Answer as soon as an option is tapped"),
  }),
  component: ({ props }) => <ChoiceFieldView {...props} />,
});

function ChoiceFieldView(props: {
  name: string;
  label: string;
  options: Array<{ id: string; label: string; description?: string }>;
  multiple: boolean;
  allowText: boolean;
  submitOnPick?: boolean;
}) {
  const busy = useBusy();
  const trigger = useTriggerAction();
  const formName = useFormName();
  const { step, count, go } = useContext(StepContext);
  const index = useContext(FieldIndexContext);
  const selected = useStateField<string[]>(props.name);
  const text = useStateField<string>(`${props.name}__text`);
  const picked = Array.isArray(selected.value) ? selected.value : [];
  const last = index === count - 1;

  const pick = (id: string, label: string) => {
    if (busy) return;
    if (props.multiple) {
      selected.setValue(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
      return;
    }
    selected.setValue([id]);
    if (!props.submitOnPick) return;
    // One tap answers: move to the next question, or send when this is the
    // last one. The host only submits once every question has a pick.
    if (!last) go(index + 1);
    void trigger(label, formName, { type: "submit_answers", params: { pick: { field: props.name, id } } });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
    const i = KEYS.indexOf(e.key.toUpperCase());
    const o = props.options[i];
    if (e.key.length === 1 && o) {
      e.preventDefault();
      pick(o.id, o.label);
    }
  };

  if (index !== step) return null;

  return (
    <fieldset onKeyDown={onKeyDown}>
      <legend className="flex w-full items-baseline gap-3 pr-2">
        <span className="font-display text-[15px] text-gold italic tabular-nums">No. {String(index + 1).padStart(2, "0")}</span>
        <span className="text-[15px] leading-snug text-ivory">{props.label}</span>
      </legend>
      {props.multiple && <p className="mt-1 pl-[3.25rem] text-xs text-stone">Pick any that apply.</p>}

      <div className="mt-4 space-y-1.5">
        {props.options.map((o, i) => {
          const on = picked.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              disabled={busy}
              aria-pressed={on}
              onClick={() => pick(o.id, o.label)}
              className={clsx(
                "group flex w-full items-center gap-3 border px-3 py-2.5 text-left transition-colors duration-150 disabled:opacity-50",
                on
                  ? "border-ivory/60 bg-ivory/[0.06]"
                  : "border-rule hover:border-ivory/30 hover:bg-white/[0.02]",
              )}
            >
              <span
                className={clsx(
                  "grid size-6 shrink-0 place-items-center border text-[11px] tabular-nums transition-colors",
                  on ? "border-ivory bg-ivory text-ink" : "border-rule text-stone group-hover:text-ivory",
                )}
              >
                {on && props.multiple ? <Check className="size-3.5" /> : KEYS[i]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-ivory">{o.label}</span>
                {o.description && <span className="mt-0.5 block text-xs text-stone">{o.description}</span>}
              </span>
              {!props.multiple && props.submitOnPick && (
                <ArrowRight
                  className={clsx(
                    "size-4 shrink-0 text-stone transition-all",
                    on ? "opacity-100" : "-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100",
                  )}
                />
              )}
            </button>
          );
        })}

        {props.allowText && (
          <label className="flex items-center gap-3 border border-dashed border-rule px-3 py-2.5 focus-within:border-ivory/40">
            <PenLine className="size-4 shrink-0 text-stone" />
            <input
              value={typeof text.value === "string" ? text.value : ""}
              disabled={busy}
              maxLength={2000}
              onChange={(e) => text.setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && text.value) {
                  e.preventDefault();
                  if (!last) go(index + 1);
                  else void trigger("Send", formName, { type: "submit_answers", params: {} });
                }
              }}
              placeholder={props.options.length ? "Something else…" : "Type your answer…"}
              className="min-w-0 flex-1 bg-transparent text-sm text-ivory outline-none placeholder:text-stone/70"
            />
          </label>
        )}
      </div>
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
      className="inline-flex items-center gap-2 bg-ivory px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-white disabled:opacity-50"
    >
      {busy && <Loader2 className="size-3.5 animate-spin" />}
      {label}
      {!busy && <CornerDownLeft className="size-3.5 opacity-60" />}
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
    submit: z.optional(SubmitButton.ref).describe("Omitted when tapping an option answers"),
  }),
  component: ({ props }) => <QuestionFormView name={props.name} prompt={props.prompt} fields={props.fields} submit={props.submit} />,
});

function QuestionFormView({
  name,
  prompt,
  fields,
  submit,
}: {
  name: string;
  prompt: string;
  fields: unknown[];
  submit?: unknown;
}) {
  const [step, setStep] = useState(0);
  const busy = useBusy();
  const count = fields.length;
  const go = (i: number) => setStep(Math.max(0, Math.min(count - 1, i)));
  const renderNode = useRenderNode();

  return (
    <FormNameContext.Provider value={name}>
      <StepContext.Provider value={{ step, count, go }}>
        <section className="border border-rule bg-ink-2/70">
          <header className="flex items-center justify-between gap-4 border-b border-rule px-4 py-2.5">
            <p className="text-[11px] tracking-[0.16em] text-stone uppercase">A few quick questions</p>
            {busy && <Loader2 className="size-3.5 animate-spin text-stone" />}
          </header>

          <div className="px-4 pt-4 pb-4">
            {prompt && <p className="mb-4 text-sm leading-relaxed text-stone">{prompt}</p>}
            {fields.map((f, i) => (
              <FieldIndexContext.Provider key={i} value={i}>
                {renderNode(f)}
              </FieldIndexContext.Provider>
            ))}
          </div>

          {(count > 1 || Boolean(submit)) && (
            <footer className="flex items-center justify-between gap-3 border-t border-rule px-4 py-2.5">
              {count > 1 ? (
                <div className="flex items-center gap-1 text-xs text-stone tabular-nums">
                  <button
                    type="button"
                    onClick={() => go(step - 1)}
                    disabled={step === 0}
                    aria-label="Previous question"
                    className="grid size-6 place-items-center hover:text-ivory disabled:opacity-30"
                  >
                    <ChevronLeft className="size-3.5" />
                  </button>
                  <span>
                    {step + 1} / {count}
                  </span>
                  <button
                    type="button"
                    onClick={() => go(step + 1)}
                    disabled={step === count - 1}
                    aria-label="Next question"
                    className="grid size-6 place-items-center hover:text-ivory disabled:opacity-30"
                  >
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              ) : (
                <span />
              )}
              {submit && step === count - 1 ? renderNode(submit) : count > 1 && step < count - 1 ? (
                <button
                  type="button"
                  onClick={() => go(step + 1)}
                  className="border border-rule px-3 py-1.5 text-[13px] text-ivory/80 hover:border-ivory/40"
                >
                  Next
                </button>
              ) : null}
            </footer>
          )}
        </section>
      </StepContext.Provider>
    </FormNameContext.Provider>
  );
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
    <section className="border border-rule bg-ink-2/70">
      <header className="flex items-center gap-2 border-b border-rule px-4 py-2.5">
        <ShieldCheck className="size-3.5 text-gold" />
        <p className="text-[11px] tracking-[0.16em] text-stone uppercase">Ready when you are</p>
      </header>
      <p className="px-4 py-4 text-[15px] leading-relaxed text-ivory">{props.prompt || "Ready to run this. Go ahead?"}</p>
      <footer className="flex items-center justify-end gap-2 border-t border-rule px-4 py-2.5">
        {props.canReject && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void trigger("Not this", props.name, { type: "approval", params: { decision: "reject" } })}
            className="px-3 py-1.5 text-[13px] text-stone transition-colors hover:text-ivory disabled:opacity-50"
          >
            Not this
          </button>
        )}
        {props.canApprove && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void trigger("Approve", props.name, { type: "approval", params: { decision: "approve" } })}
            className="inline-flex items-center gap-2 bg-ivory px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
            Approve
          </button>
        )}
      </footer>
    </section>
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
