"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Loader2, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import {
  ASPECT_RATIOS,
  DURATIONS,
  RESOLUTIONS,
  TASKS,
  TASK_GROUPS,
  customCount,
  type ComposeOptions,
  type GenerationPrefs,
  type Task,
} from "@/lib/presets";

interface ModelOption {
  id: string;
  title: string;
  description: string;
}

// Client-side cache shared by every composer instance.
const modelCache = new Map<Task, Promise<ModelOption[]>>();
function loadModels(task: Task): Promise<ModelOption[]> {
  let p = modelCache.get(task);
  if (!p) {
    p = fetch(`/api/models?task=${task}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? "Couldn't load models");
        return (d.models ?? []) as ModelOption[];
      })
      .catch((e) => {
        modelCache.delete(task); // allow a retry next time
        throw e;
      });
    modelCache.set(task, p);
  }
  return p;
}

type Group = (typeof TASK_GROUPS)[number];

interface Props {
  options: ComposeOptions;
  onChange: (patch: Partial<ComposeOptions>) => void;
  up?: boolean;
}

/**
 * Model selection for image, video, audio and 3D. Choices become the SDK's
 * per-response generation_settings_overrides (preferredModels + preferences).
 * "Auto" leaves the choice to the agent.
 */
export function ModelPanel({ options, onChange, up }: Props) {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<Group>("Image");
  const ref = useRef<HTMLDivElement>(null);
  const count = customCount(options);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const setModel = (task: Task, id: string) => {
    const models = { ...options.models };
    if (id) models[task] = id;
    else delete models[task];
    onChange({ models });
  };
  const setPref = <K extends keyof GenerationPrefs>(key: K, value: GenerationPrefs[K] | undefined) => {
    const prefs = { ...options.prefs };
    if (value === undefined) delete prefs[key];
    else prefs[key] = value;
    onChange({ prefs });
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Models and settings"
        className={clsx(
          "flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] transition-colors",
          count ? "bg-accent/15 text-fg" : "text-muted hover:bg-panel-2 hover:text-fg",
        )}
      >
        <SlidersHorizontal className="size-3.5" />
        <span className="hidden sm:inline">Models</span>
        {count > 0 && (
          <span className="bg-aurora grid size-4 place-items-center rounded-full text-[10px] font-semibold text-accent-fg">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Models and settings"
          className={clsx(
            "absolute right-0 z-30 w-[min(92vw,380px)] rounded-2xl border border-border bg-panel p-3 shadow-2xl shadow-black/60",
            up ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium">Models &amp; settings</p>
            <div className="flex items-center gap-1">
              {count > 0 && (
                <button
                  type="button"
                  onClick={() => onChange({ models: {}, prefs: {} })}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-panel-2 hover:text-fg"
                >
                  <RotateCcw className="size-3" /> Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-muted hover:bg-panel-2"
                aria-label="Close"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          <div role="tablist" className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-panel-2 p-1">
            {TASK_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={g === group}
                onClick={() => setGroup(g)}
                className={clsx(
                  "rounded-lg py-1.5 text-xs transition-colors",
                  g === group ? "bg-panel text-fg shadow" : "text-muted hover:text-fg",
                )}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {TASKS.filter((t) => t.group === group).map((t) => (
              <ModelSelect
                key={t.id}
                task={t.id}
                label={t.label}
                value={options.models[t.id] ?? ""}
                onChange={(id) => setModel(t.id, id)}
              />
            ))}

            {(group === "Image" || group === "Video") && (
              <ChipRow
                label="Aspect ratio"
                values={ASPECT_RATIOS}
                value={options.prefs.aspect_ratio}
                onChange={(v) => setPref("aspect_ratio", v)}
              />
            )}
            {group === "Video" && (
              <>
                <ChipRow
                  label="Resolution"
                  values={RESOLUTIONS}
                  value={options.prefs.resolution}
                  onChange={(v) => setPref("resolution", v)}
                />
                <ChipRow
                  label="Duration (seconds)"
                  values={DURATIONS}
                  value={options.prefs.duration as (typeof DURATIONS)[number] | undefined}
                  onChange={(v) => setPref("duration", v)}
                />
                <label className="flex items-center justify-between text-xs text-muted">
                  Generate audio with video
                  <input
                    type="checkbox"
                    checked={options.prefs.generate_audio ?? false}
                    onChange={(e) => setPref("generate_audio", e.target.checked ? true : undefined)}
                    className="size-4 accent-[var(--accent)]"
                  />
                </label>
              </>
            )}
          </div>
          <p className="mt-3 text-[11px] text-muted">
            Auto lets the agent pick the best model for each step.
          </p>
        </div>
      )}
    </div>
  );
}

function ModelSelect({
  task,
  label,
  value,
  onChange,
}: {
  task: Task;
  label: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const [models, setModels] = useState<ModelOption[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadModels(task)
      .then((m) => !cancelled && setModels(m))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [task]);

  const current = models?.find((m) => m.id === value);

  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-xs text-muted">
        {label}
        {!models && !error && <Loader2 className="size-3 animate-spin" />}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border bg-panel-2 px-2.5 py-2 text-sm outline-none focus:border-accent"
      >
        <option value="">Auto (agent decides)</option>
        {/* Keep a saved choice visible even if the list didn't load. */}
        {value && !current && <option value={value}>{value}</option>}
        {models?.map((m) => (
          <option key={m.id} value={m.id}>
            {m.title}
          </option>
        ))}
      </select>
      {current?.description && <span className="mt-1 block truncate text-[11px] text-muted">{current.description}</span>}
      {error && <span className="mt-1 block text-[11px] text-danger">{error}</span>}
    </label>
  );
}

function ChipRow<T extends string | number>({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: readonly T[];
  value: T | undefined;
  onChange: (v: T | undefined) => void;
}) {
  return (
    <div>
      <p className="mb-1 text-xs text-muted">{label}</p>
      <div className="flex flex-wrap gap-1">
        {values.map((v) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={v === value}
            onClick={() => onChange(v === value ? undefined : v)}
            className={clsx(
              "rounded-md border px-2 py-1 text-xs transition-colors",
              v === value ? "border-accent bg-accent/20 text-fg" : "border-border text-muted hover:text-fg",
            )}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
