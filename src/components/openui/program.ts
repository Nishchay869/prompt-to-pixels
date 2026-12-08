import { jsonToOpenUI, type ElementNode } from "@openuidev/lang-core";
import type { Library } from "@openuidev/react-lang";
import type { AgentAnswer, AgentInputRequestItem } from "@/lib/types";

/** Build an OpenUI element node. */
function el(typeName: string, props: Record<string, unknown>): ElementNode {
  return { type: "element", typeName, props, partial: false, hasDynamicProps: false };
}

/** Agent input request (fal SDK JSON) → OpenUI element tree. */
export function toElementTree(req: AgentInputRequestItem): ElementNode {
  if (req.kind === "approval") {
    return el("AgentInput", {
      body: el("ApprovalPanel", {
        name: req.id,
        prompt: req.prompt ?? "",
        canApprove: req.accepted_answers.includes("approve"),
        canReject: req.accepted_answers.includes("reject"),
      }),
    });
  }
  // Single-choice questions answer on the tap: no separate Continue step.
  const quick = req.questions.every((q) => !q.multiple);
  const needsSubmit = !quick || req.questions.some((q) => q.allow_text);
  return el("AgentInput", {
    body: el("QuestionForm", {
      name: req.id,
      prompt: req.prompt ?? "",
      fields: req.questions.map((q) =>
        el("ChoiceField", {
          name: q.id,
          label: q.text,
          options: q.options.map((o) => ({
            id: o.id,
            label: o.label,
            ...(o.description ? { description: o.description } : {}),
          })),
          multiple: q.multiple,
          allowText: q.allow_text,
          submitOnPick: quick,
        }),
      ),
      ...(needsSubmit ? { submit: el("SubmitButton", { label: quick ? "Send" : "Continue" }) } : {}),
    }),
  });
}

/** Agent input request → OpenUI Lang program text. */
export function toProgram(req: AgentInputRequestItem, library: Library): string {
  return jsonToOpenUI(toElementTree(req), library);
}

/**
 * Read a field from OpenUI's form state. The renderer stores fields as
 * { [formName]: { [field]: { value, componentType } } }; we also accept a
 * flat map so a format change degrades gracefully.
 */
function readField(formState: Record<string, unknown> | undefined, form: string, field: string): unknown {
  if (!formState) return undefined;
  const scoped = formState[form];
  const pick = (v: unknown) =>
    v && typeof v === "object" && "value" in (v as Record<string, unknown>)
      ? (v as { value: unknown }).value
      : v;
  if (scoped && typeof scoped === "object" && field in (scoped as Record<string, unknown>)) {
    return pick((scoped as Record<string, unknown>)[field]);
  }
  return field in formState ? pick(formState[field]) : undefined;
}

/**
 * OpenUI form state → AgentAnswer, applying the SDK's rules: every question
 * answered once, only returned option ids, at most one when !multiple, text
 * only when allow_text. Returns an error string when incomplete.
 */
export function toAnswer(
  req: AgentInputRequestItem,
  formState: Record<string, unknown> | undefined,
  /** An option tapped just now, applied over formState (its store write may not have landed yet). */
  pick?: { field: string; id: string },
): AgentAnswer | string {
  if (pick) {
    const form = (formState?.[req.id] ?? {}) as Record<string, unknown>;
    formState = { ...formState, [req.id]: { ...form, [pick.field]: { value: [pick.id] } } };
  }
  if (req.kind === "approval") return "Use Approve or Not this.";
  const answers: Extract<AgentAnswer, { kind: "answers" }>["answers"] = [];
  for (const q of req.questions) {
    const raw = readField(formState, req.id, q.id);
    const valid = new Set(q.options.map((o) => o.id));
    let selected = (Array.isArray(raw) ? raw : []).filter(
      (x): x is string => typeof x === "string" && valid.has(x),
    );
    selected = [...new Set(selected)];
    if (!q.multiple) selected = selected.slice(0, 1);
    const textRaw = readField(formState, req.id, `${q.id}__text`);
    const text = q.allow_text && typeof textRaw === "string" ? textRaw.trim().slice(0, 2000) : "";
    if (!selected.length && !text) return `Answer “${q.text}” to continue.`;
    answers.push({ question_id: q.id, selected_option_ids: selected, ...(text ? { text } : {}) });
  }
  return { kind: "answers", answers };
}
