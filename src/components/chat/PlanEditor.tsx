"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ListChecks,
  Loader2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { PlanActionInput } from "@/lib/chat-store";
import type { AgentBlockPart, AgentInputRequestItem } from "@/lib/types";

export interface PlanStep {
  id?: string;
  label: string;
  detail?: string;
  endpoint_id?: string | null;
  model_pinned: boolean;
  requires_approval: boolean;
}

interface Props {
  block: AgentBlockPart;
  /** False while the response is running; the plan is read-only then. */
  editable: boolean;
  /** Pending approval whose target is this plan, if any. */
  approval: AgentInputRequestItem | null;
  onAction: (input: Omit<PlanActionInput, "planId">) => Promise<void>;
}

let keySeq = 0;
type Row = PlanStep & { key: string };

function toRows(steps: PlanStep[]): Row[] {
  return steps.map((s) => ({ ...s, key: s.id ?? `new-${++keySeq}` }));
}

function readSteps(block: AgentBlockPart): { title: string; steps: PlanStep[] } {
  const data = (block.data ?? {}) as { title?: string; steps?: PlanStep[] };
  return { title: data.title ?? "Plan", steps: Array.isArray(data.steps) ? data.steps : [] };
}

/**
 * Editable plan (fal Agent SDK plan block): edit, reorder, add or remove
 * steps and mark approval checkpoints, then save, run or approve.
 */
export function PlanEditor({ block, editable, approval, onAction }: Props) {
  const original = useMemo(() => readSteps(block), [block]);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<Row[]>(() => toRows(original.steps));
  const [busy, setBusy] = useState<null | "save" | "run" | "reject">(null);
  const [error, setError] = useState<string | null>(null);
  const [lastRevision, setLastRevision] = useState(block.revision);

  // A new revision from the server (after a save, a conflict reload, or an
  // edit elsewhere) is the source of truth: adopt it, including server ids
  // for newly added steps.
  if (block.revision !== lastRevision) {
    setLastRevision(block.revision);
    setRows(toRows(original.steps));
  }

  const dirty = useMemo(() => {
    const strip = (s: PlanStep[]) =>
      s.map(({ id, label, endpoint_id, model_pinned, requires_approval }) => ({
        id, label: label.trim(), endpoint_id: endpoint_id ?? null, model_pinned, requires_approval,
      }));
    return JSON.stringify(strip(rows)) !== JSON.stringify(strip(original.steps));
  }, [rows, original.steps]);

  const valid = rows.length >= 1 && rows.length <= 50 && rows.every((r) => r.label.trim() && r.label.length <= 500);
  const pendingApproval = approval?.status === "pending" ? approval : null;

  const update = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, d: -1 | 1) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const payloadSteps = () =>
    rows.map(({ id, label, endpoint_id, model_pinned, requires_approval }) => ({
      ...(id ? { id } : {}),
      label: label.trim(),
      endpoint_id: endpoint_id ?? null,
      model_pinned: Boolean(model_pinned && endpoint_id),
      requires_approval,
    }));

  async function act(kind: "save" | "run" | "reject") {
    setBusy(kind);
    setError(null);
    try {
      if (kind === "reject") {
        await onAction({ action: "reject", expected_revision: block.revision, inputRequestId: pendingApproval?.id });
      } else if (kind === "save") {
        await onAction({ action: "save", expected_revision: block.revision, title: original.title, steps: payloadSteps() });
        setEditing(false);
      } else {
        await onAction({
          action: pendingApproval ? "approve" : "run",
          expected_revision: block.revision,
          inputRequestId: pendingApproval?.id,
          ...(dirty ? { title: original.title, steps: payloadSteps() } : {}),
        });
        setEditing(false);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const canEdit = editable && busy === null;

  return (
    <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/10 to-accent-2/5 p-4">
      <div className="mb-3 flex items-center gap-2">
        <ListChecks className="size-4 text-accent" />
        <p className="flex-1 text-sm font-medium">{original.title}</p>
        <span className="text-[11px] text-muted">rev {block.revision}</span>
        {editable && !editing && (
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-panel hover:text-fg"
          >
            <Pencil className="size-3" /> Edit plan
          </button>
        )}
      </div>

      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.key} className="flex items-start gap-2">
            <span className="mt-2 grid size-5 shrink-0 place-items-center rounded-full bg-panel text-[11px] text-muted tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              {editing ? (
                <input
                  value={r.label}
                  maxLength={500}
                  disabled={!canEdit}
                  onChange={(e) => update(r.key, { label: e.target.value })}
                  aria-label={`Step ${i + 1}`}
                  placeholder="Describe this step"
                  className={clsx(
                    "w-full rounded-lg border bg-panel px-3 py-1.5 text-sm outline-none focus:border-accent",
                    r.label.trim() ? "border-border" : "border-danger/60",
                  )}
                />
              ) : (
                <p className="pt-1.5 text-sm">{r.label}</p>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                {r.endpoint_id && (
                  <span title={r.endpoint_id} className="rounded bg-panel px-1.5 py-0.5">
                    {r.model_pinned ? "Pinned: " : "Suggested: "}
                    {r.endpoint_id.split("/").slice(1).join("/") || r.endpoint_id}
                  </span>
                )}
                {editing ? (
                  <button
                    type="button"
                    disabled={!canEdit}
                    aria-pressed={r.requires_approval}
                    onClick={() => update(r.key, { requires_approval: !r.requires_approval })}
                    className={clsx(
                      "flex items-center gap-1 rounded px-1.5 py-0.5",
                      r.requires_approval ? "bg-accent/20 text-fg" : "hover:bg-panel",
                    )}
                  >
                    <ShieldCheck className="size-3" /> Pause for my approval
                  </button>
                ) : (
                  r.requires_approval && (
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="size-3" /> Pauses for approval
                    </span>
                  )
                )}
              </div>
            </div>
            {editing && (
              <div className="flex shrink-0 items-center">
                <IconBtn label="Move up" disabled={!canEdit || i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="size-3.5" />
                </IconBtn>
                <IconBtn label="Move down" disabled={!canEdit || i === rows.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="size-3.5" />
                </IconBtn>
                <IconBtn
                  label="Remove step"
                  disabled={!canEdit || rows.length <= 1}
                  onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                >
                  <Trash2 className="size-3.5" />
                </IconBtn>
              </div>
            )}
          </li>
        ))}
      </ol>

      {editing && (
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            disabled={!canEdit || rows.length >= 50}
            onClick={() =>
              setRows((rs) => [...rs, { key: `new-${++keySeq}`, label: "", model_pinned: false, requires_approval: false }])
            }
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-panel hover:text-fg disabled:opacity-40"
          >
            <Plus className="size-3.5" /> Add step
          </button>
          {dirty && (
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => setRows(toRows(original.steps))}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-panel hover:text-fg"
            >
              <RotateCcw className="size-3.5" /> Undo changes
            </button>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-xs text-danger">{error}</p>}

      {editable && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            disabled={busy !== null || !valid}
            onClick={() => act("run")}
            className="bg-aurora flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium text-accent-fg disabled:opacity-50"
          >
            {busy === "run" ? <Loader2 className="size-3.5 animate-spin" /> : pendingApproval ? <Check className="size-3.5" /> : <Play className="size-3.5" />}
            {pendingApproval ? (dirty ? "Save & approve" : "Approve & run") : dirty ? "Save & run" : "Run plan"}
          </button>
          {editing && dirty && (
            <button
              disabled={busy !== null || !valid}
              onClick={() => act("save")}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-panel disabled:opacity-50"
            >
              {busy === "save" && <Loader2 className="size-3.5 animate-spin" />}
              Save changes
            </button>
          )}
          {pendingApproval && pendingApproval.kind === "approval" && pendingApproval.accepted_answers.includes("reject") && (
            <button
              disabled={busy !== null}
              onClick={() => act("reject")}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-panel hover:text-fg disabled:opacity-50"
            >
              {busy === "reject" ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
              Not this
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-7 place-items-center rounded-md text-muted hover:bg-panel hover:text-fg disabled:opacity-30"
    >
      {children}
    </button>
  );
}
