"use client";

import { useState } from "react";
import clsx from "clsx";
import { Copy, ImagePlus, Loader2, Pencil, Play, Plus, Trash2, Zap } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ModelPanel } from "@/components/chat/ModelPanel";
import { useStudio, type SkillDraft } from "@/components/StudioProvider";
import {
  DEFAULT_OPTIONS,
  INTENTS,
  QUALITIES,
  STYLES,
  sanitizeOptions,
  type ComposeOptions,
} from "@/lib/presets";
import type { Skill } from "@/lib/types";

/** Library of saved skills: run in one click, create, edit, delete. */
export function SkillsDialog() {
  const { skills, skillsOpen, setSkillsOpen, runSkill, openSkillEditor, refreshSkills } = useStudio();
  const [deleting, setDeleting] = useState<string | null>(null);

  async function remove(s: Skill) {
    if (!confirm(`Delete the skill “${s.name}”?`)) return;
    setDeleting(s.id);
    await fetch(`/api/skills/${s.id}`, { method: "DELETE" }).catch(() => {});
    setDeleting(null);
    refreshSkills();
  }

  return (
    <Modal open={skillsOpen} onClose={() => setSkillsOpen(false)} title="Skills" wide>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Reusable recipes: a prompt plus output, style and model settings. Run one in a click.
        </p>
        <button
          onClick={() => openSkillEditor({})}
          className="bg-aurora flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-accent-fg"
        >
          <Plus className="size-4" /> New skill
        </button>
      </div>
      {!skills && <Loader2 className="mx-auto my-8 size-5 animate-spin text-muted" />}
      <div className="grid gap-2 sm:grid-cols-2">
        {skills?.map((s) => (
          <div key={s.id} className="group flex flex-col rounded-xl border border-border bg-panel-2/50 p-3">
            <div className="flex items-start gap-2">
              <span className="bg-aurora mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg text-accent-fg">
                <Zap className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                  {s.name}
                  {s.builtin && <span className="rounded bg-panel px-1.5 py-0.5 text-[10px] font-normal text-muted">Built-in</span>}
                  {s.needs_media && <ImagePlus className="size-3.5 text-muted" aria-label="Needs your media" />}
                </p>
                <p className="line-clamp-2 text-xs text-muted">{s.description || s.prompt}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1">
              <button
                onClick={() => runSkill(s)}
                className="flex items-center gap-1 rounded-lg bg-fg px-2.5 py-1 text-xs font-medium text-bg hover:opacity-90"
              >
                <Play className="size-3 fill-current" /> Run
              </button>
              {s.builtin ? (
                <IconAction label="Duplicate and edit" onClick={() => openSkillEditor({ ...s, id: undefined, builtin: false, name: `${s.name} (copy)` })}>
                  <Copy className="size-3.5" />
                </IconAction>
              ) : (
                <>
                  <IconAction label="Edit" onClick={() => openSkillEditor(s)}>
                    <Pencil className="size-3.5" />
                  </IconAction>
                  <IconAction label="Delete" onClick={() => remove(s)}>
                    {deleting === s.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  </IconAction>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function IconAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="grid size-7 place-items-center rounded-lg text-muted hover:bg-panel hover:text-fg"
    >
      {children}
    </button>
  );
}

/** Create or edit a skill. */
export function SkillEditor() {
  const { skillEditor, openSkillEditor, refreshSkills } = useStudio();
  return (
    <Modal
      open={skillEditor !== null}
      onClose={() => openSkillEditor(null)}
      title={skillEditor?.id ? "Edit skill" : "New skill"}
      wide
    >
      {skillEditor && (
        <SkillForm
          key={skillEditor.id ?? "new"}
          draft={skillEditor}
          onDone={() => {
            openSkillEditor(null);
            refreshSkills();
          }}
        />
      )}
    </Modal>
  );
}

function SkillForm({ draft, onDone }: { draft: SkillDraft; onDone: () => void }) {
  const [name, setName] = useState(draft.name ?? "");
  const [description, setDescription] = useState(draft.description ?? "");
  const [prompt, setPrompt] = useState(draft.prompt ?? "");
  const [needsMedia, setNeedsMedia] = useState(draft.needs_media ?? false);
  const [options, setOptions] = useState<ComposeOptions>(() =>
    draft.options ? sanitizeOptions(draft.options) : DEFAULT_OPTIONS,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(draft.id ? `/api/skills/${draft.id}` : "/api/skills", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, prompt, options, needs_media: needsMedia }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't save the skill");
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const field = "w-full rounded-lg border border-border bg-panel-2 px-3 py-2 text-sm outline-none focus:border-accent";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs text-muted">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required className={clsx(field, "mt-1")} placeholder="e.g. Weekly product drop" />
        </label>
        <label className="block text-xs text-muted">
          Description <span className="opacity-60">(optional)</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} className={clsx(field, "mt-1")} placeholder="What it makes" />
        </label>
      </div>
      <label className="block text-xs text-muted">
        Prompt
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          maxLength={4000}
          required
          rows={4}
          className={clsx(field, "mt-1 resize-y")}
          placeholder="Describe what this skill should create…"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-xs text-muted">
          Output
          <select value={options.intent} onChange={(e) => setOptions((o) => ({ ...o, intent: e.target.value as ComposeOptions["intent"] }))} className={clsx(field, "mt-1")}>
            {INTENTS.map((i) => (
              <option key={i.id} value={i.id}>{i.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-muted">
          Style
          <select value={options.styleId ?? ""} onChange={(e) => setOptions((o) => ({ ...o, styleId: e.target.value || null }))} className={clsx(field, "mt-1")}>
            <option value="">None</option>
            {STYLES.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-muted">
          Quality
          <select value={options.quality} onChange={(e) => setOptions((o) => ({ ...o, quality: e.target.value as ComposeOptions["quality"] }))} className={clsx(field, "mt-1")}>
            {QUALITIES.map((q) => (
              <option key={q.id} value={q.id}>{q.label}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-panel-2/40 px-3 py-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={needsMedia} onChange={(e) => setNeedsMedia(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          Needs an image or video from me
        </label>
        <ModelPanel options={options} onChange={(patch) => setOptions((o) => ({ ...o, ...patch }))} />
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-panel-2">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="bg-aurora flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium text-accent-fg disabled:opacity-50">
          {saving && <Loader2 className="size-3.5 animate-spin" />}
          Save skill
        </button>
      </div>
    </form>
  );
}
