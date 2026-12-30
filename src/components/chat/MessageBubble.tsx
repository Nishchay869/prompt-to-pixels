"use client";

import { memo, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { useRouter } from "next/navigation";
import remarkGfm from "remark-gfm";
import clsx from "clsx";
import {
  AlertTriangle,
  Ban,
  Brain,
  ChevronDown,
  Coins,
  Clapperboard,
  Download,
  Eraser,
  Expand,
  Frame,
  Scissors,
  ScanLine,
  Sparkle,
  Film,
  ImageIcon,
  ListChecks,
  Loader2,
  Music,
  RotateCw,
  Wand2,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { PendingInputCard } from "./PendingInputCard";
import { AssistantMark } from "./AssistantMark";
import { PlanEditor } from "./PlanEditor";
import { EraseEditor } from "./EraseEditor";
import type { PlanActionInput } from "@/lib/chat-store";
import { ModelViewer } from "@/components/media/ModelViewer";
import { Spiral } from "@/components/ui/Spiral";
import { money } from "@/lib/money";
import type {
  AgentActivity,
  AgentAnswer,
  AgentArtifactItem,
  AgentBlockPart,
  AgentInputRequestItem,
  AgentOperationItem,
  AgentSnapshot,
  Attachment,
  Message,
} from "@/lib/types";
import { isSettled } from "@/lib/types";
import { onDownload } from "@/lib/download";

interface Props {
  message: Message;
  live: boolean;
  /** answer === null replays the saved answer (pending_submission retry). */
  onAnswer: (inputRequestId: string, answer: AgentAnswer | null) => Promise<void>;
  onReuse: (a: Attachment, prompt?: string) => void;
  onRetry?: () => void;
  /** Save a user prompt as a reusable skill. */
  onSaveSkill?: (message: Message) => void;
  /** Save / run / approve an editable plan in this message. */
  onPlanAction?: (input: PlanActionInput) => Promise<void>;
}

export const MessageBubble = memo(function MessageBubble(props: Props) {
  return props.message.role === "user" ? (
    <UserBubble message={props.message} onSaveSkill={props.onSaveSkill} />
  ) : (
    <AssistantBubble {...props} />
  );
});

// ---------------------------------------------------------------------------

function UserBubble({
  message,
  onSaveSkill,
}: {
  message: Message;
  onSaveSkill?: (m: Message) => void;
}) {
  return (
    <div className="group flex flex-col items-end gap-2">
      {message.attachments.length > 0 && (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
          {message.attachments.map((a) => (
            <div
              key={a.url}
              className="size-24 overflow-hidden border border-rule bg-ink-2"
            >
              {a.kind === "video" ? (
                <video src={a.url} muted preload="metadata" className="size-full object-cover" />
              ) : a.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.url} alt={a.name ?? "Attachment"} className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center text-xs text-muted">{a.kind}</div>
              )}
            </div>
          ))}
        </div>
      )}
      {message.text && (
        <div className="max-w-[85%] border border-rule bg-white/[0.035] px-4 py-2.5 text-[15px] leading-6 text-ivory whitespace-pre-wrap">
          {message.text}
        </div>
      )}
      {message.text && onSaveSkill && !message.id.startsWith("tmp-") && (
        <button
          onClick={() => onSaveSkill(message)}
          className="flex items-center gap-1 rounded-md px-2 py-0.5 text-xs text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-fg focus:opacity-100"
        >
          <Zap className="size-3" /> Save as skill
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

type Block =
  | { kind: "text"; key: string; text: string }
  | { kind: "plan"; key: string; block: AgentBlockPart }
  | { kind: "op"; key: string; op: AgentOperationItem }
  | { kind: "media"; key: string; items: AgentArtifactItem[] }
  | { kind: "input"; key: string; id: string };

/** Flatten snapshot output into ordered UI blocks; group adjacent media. */
function toBlocks(s: AgentSnapshot): Block[] {
  const out: Block[] = [];
  const shown = new Set<string>();
  const artifactsById = new Map(s.artifacts.map((a) => [a.id, a]));

  const pushMedia = (items: AgentArtifactItem[]) => {
    const fresh = items.filter((a) => !shown.has(a.id) && a.files?.length);
    if (!fresh.length) return;
    fresh.forEach((a) => shown.add(a.id));
    const prev = out[out.length - 1];
    if (prev?.kind === "media") prev.items.push(...fresh);
    else out.push({ kind: "media", key: `m-${fresh[0].id}`, items: fresh });
  };

  for (const item of s.output) {
    if (item.type === "message") {
      item.content.forEach((c, i) => {
        if (c.type === "output_text" && c.text.trim()) {
          out.push({ kind: "text", key: `${item.id}-${i}`, text: c.text });
        } else if (c.type === "fal.block") {
          if (c.kind === "plan") out.push({ kind: "plan", key: c.id, block: c });
          else if (c.fallback_text)
            out.push({ kind: "text", key: c.id, text: c.fallback_text });
        }
      });
    } else if (item.type === "fal.operation") {
      if (item.status === "completed" && item.artifact_ids.length) {
        pushMedia(item.artifact_ids.map((id) => artifactsById.get(id)!).filter(Boolean));
      } else {
        out.push({ kind: "op", key: item.id, op: item });
      }
    } else if (item.type === "fal.artifact") {
      pushMedia([item]);
    } else if (item.type === "fal.input_request") {
      out.push({ kind: "input", key: item.id, id: item.id });
    }
  }
  pushMedia(s.artifacts);
  return out;
}

function AssistantBubble({ message, live, onAnswer, onReuse, onRetry, onPlanAction }: Props) {
  const s = message.snapshot;
  const status = message.status;
  const working = !isSettled(status) && status !== "waiting_for_input";
  const blocks = s ? toBlocks(s) : [];
  const hasVisible = blocks.length > 0;
  const inputById = new Map(
    (s?.output ?? [])
      .filter((o) => o.type === "fal.input_request")
      .map((o) => [o.id, o]),
  );
  for (const p of s?.pending_inputs ?? []) inputById.set(p.id, p);
  const pendingIds = new Set(s?.pending_inputs.map((p) => p.id));
  // Approvals that target a plan are handled inside the plan editor.
  const planIds = new Set(blocks.filter((b) => b.kind === "plan").map((b) => (b.kind === "plan" ? b.block.id : "")));
  const planApproval = (planId: string) =>
    (s?.output ?? []).find(
      (o): o is AgentInputRequestItem =>
        o.type === "fal.input_request" && o.kind === "approval" && o.target.item_id === planId,
    ) ?? null;
  const planEditable = !live && (isSettled(status) || status === "waiting_for_input") && !s?.pending_submission;

  return (
    <div className="flex gap-3">
      <div className="mt-0.5">
        <AssistantMark active={live || working} />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        {s && s.activities.length > 0 && (
          <Activities activities={s.activities} working={working} />
        )}

        {!hasVisible && working && (
          <div className="flex items-center gap-2 py-1 text-sm text-muted">
            <Loader2 className="size-4 animate-spin" />
            {status === "queued" ? "Getting started…" : "Thinking…"}
          </div>
        )}

        {blocks.map((b) => {
          switch (b.kind) {
            case "text":
              return (
                <div key={b.key} className="prose-chat text-[15px]">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{b.text}</ReactMarkdown>
                </div>
              );
            case "plan":
              return onPlanAction ? (
                <PlanEditor
                  key={b.key}
                  block={b.block}
                  editable={planEditable}
                  approval={(() => {
                    const a = planApproval(b.block.id);
                    return a && pendingIds.has(a.id) ? a : null;
                  })()}
                  onAction={(input) => onPlanAction({ ...input, planId: b.block.id })}
                />
              ) : (
                <PlanCard key={b.key} block={b.block} />
              );
            case "op":
              return <OperationCard key={b.key} op={b.op} />;
            case "media":
              return <MediaGrid key={b.key} items={b.items} onReuse={onReuse} />;
            case "input": {
              const req = inputById.get(b.id);
              if (!req || req.type !== "fal.input_request") return null;
              if (onPlanAction && req.kind === "approval" && planIds.has(req.target.item_id)) return null;
              return (
                <PendingInputCard
                  key={b.key}
                  request={req}
                  active={pendingIds.has(req.id) && !s?.pending_submission}
                  onAnswer={(a) => onAnswer(req.id, a)}
                />
              );
            }
          }
        })}

        {s?.pending_submission && (
          <PendingSubmissionNotice
            message={s.pending_submission.error.message}
            onRetry={() => onAnswer(s.pending_submission!.input_request_id, null)}
          />
        )}

        {status === "failed" && (
          <Notice tone="error" action={onRetry && { label: "Try again", onClick: onRetry }}>
            {s?.error?.message || message.text || "The agent couldn't finish this one."}
          </Notice>
        )}
        {s?.cost_usd != null && s.cost_usd > 0 && (
          <p
            className="flex items-center gap-1 text-[11px] text-muted tabular-nums"
            title={
              s.cost_kind === "settled"
                ? "Final cost charged by fal for this run"
                : "Estimated cost; the final charge is settled when the run finishes"
            }
          >
            <Coins className="size-3" />
            {s.cost_kind === "settled" ? money(s.cost_usd) : `≈ ${money(s.cost_usd)}`}
            <span className="opacity-70">{s.cost_kind === "settled" ? "charged" : "estimated"}</span>
          </p>
        )}
        {status === "cancelled" && (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Ban className="size-3.5" /> Stopped
          </p>
        )}
        {status === "incomplete" && (
          <Notice tone="warn">The run ended before finishing. Ask the agent to continue.</Notice>
        )}
        {!live && !isSettled(status) && status !== "waiting_for_input" && message.text && (
          <Notice tone="warn">{message.text}</Notice>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Activities({ activities, working }: { activities: AgentActivity[]; working: boolean }) {
  const [open, setOpen] = useState(false);
  const running = [...activities].reverse().find((a) => a.status === "running");
  const done = activities.filter((a) => a.status === "completed").length;
  if (!working && done === 0) return null;

  return (
    <div className="text-sm">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 text-muted hover:text-fg"
        aria-expanded={open}
      >
        {working ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <ListChecks className="size-3.5" />
        )}
        <span className="truncate">
          {working && running ? running.label : `${done} step${done === 1 ? "" : "s"}`}
        </span>
        <ChevronDown className={clsx("size-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ol className="mt-2 space-y-1.5 border-l border-border pl-4">
          {activities.map((a) => (
            <li key={a.id} className="text-xs text-muted">
              <div className="flex items-center gap-1.5">
                {a.status === "running" ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : a.kind === "reasoning" ? (
                  <Brain className="size-3" />
                ) : (
                  <Wrench className="size-3" />
                )}
                <span className="text-fg/80">{a.label}</span>
                {a.duration_ms != null && (
                  <span className="tabular-nums">· {(a.duration_ms / 1000).toFixed(1)}s</span>
                )}
              </div>
              {a.kind === "reasoning" && a.content && (
                <p className="mt-1 line-clamp-4 pl-4.5 whitespace-pre-wrap">{a.content}</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function PlanCard({ block }: { block: AgentBlockPart }) {
  const data = block.data as { title?: string; steps?: Array<{ id: string; label: string; detail?: string }> };
  if (!data?.steps?.length) return null;
  return (
    <div className="border border-rule bg-ink-2/60 p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium">
        <ListChecks className="size-4 text-gold" /> {data.title || "Plan"}
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        {data.steps.map((s) => (
          <li key={s.id}>
            {s.label}
            {s.detail && <span className="block text-xs text-muted">{s.detail}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Human label for a generation step: no model ids unless hovered. */
function operationLabel(op: AgentOperationItem) {
  if (op.progress?.message) return op.progress.message;
  const k = `${op.kind} ${op.name}`.toLowerCase();
  const verb =
    op.status === "queued" ? "Queued" : op.status === "failed" ? "Failed" : op.status === "cancelled" ? "Stopped" : "Creating";
  if (/video|animate|i2v|t2v|kling|veo|wan|luma|runway|seedance|hailuo|minimax/.test(k))
    return `${verb} video`;
  if (/upscal/.test(k)) return `${verb === "Creating" ? "Upscaling" : verb} image`;
  if (/edit|inpaint|remove|background|kontext/.test(k)) return `${verb === "Creating" ? "Editing" : verb} image`;
  if (/audio|music|speech|tts|sound/.test(k)) return `${verb} audio`;
  if (/3d|mesh|glb|trellis|hunyuan3d|rodin/.test(k)) return `${verb} 3D model`;
  return `${verb} image`;
}

/** Typical wall-clock seconds per kind of job, used when fal sends no progress. */
function expectedSeconds(label: string) {
  if (/video/i.test(label)) return 75;
  if (/3D/.test(label)) return 45;
  if (/audio/i.test(label)) return 20;
  return 14;
}

/**
 * Percent complete for an operation. Uses real `progress` when the job reports
 * it; otherwise eases toward 95% over the expected duration so the number keeps
 * moving without ever claiming to be done before the result arrives.
 */
function useOperationPercent(op: AgentOperationItem, label: string) {
  const real =
    op.progress?.total && op.progress.total > 0
      ? Math.min(100, (op.progress.completed / op.progress.total) * 100)
      : null;
  const active = op.status === "queued" || op.status === "in_progress";
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [active]);
  if (op.status === "completed") return 100;
  const elapsed = (now - startedAt) / 1000;
  const estimate =
    op.status === "queued"
      ? Math.min(6, elapsed * 1.5)
      : 95 * (1 - Math.exp((-2.4 * elapsed) / expectedSeconds(label)));
  // Never go backwards when real progress arrives mid-way.
  return Math.floor(real === null ? estimate : Math.max(real, Math.min(estimate, real + 5)));
}

function OperationCard({ op }: { op: AgentOperationItem }) {
  const label = operationLabel(op);
  const isVideo = /video/i.test(label);
  const failed = op.status === "failed";
  const cancelled = op.status === "cancelled";
  const pct = useOperationPercent(op, label);

  // A failed attempt (e.g. a model the key can't use) is internal: the agent
  // retries with another model, and a failed run still shows its own error.
  if (failed) return null;

  if (cancelled) {
    return (
      <div
        title={op.name}
        className="relative flex aspect-video max-w-sm flex-col items-center justify-center gap-2 overflow-hidden border border-rule text-sm text-stone"
      >
        {isVideo ? <Clapperboard className="size-5" /> : <Ban className="size-5" />}
        <span>{label}</span>
      </div>
    );
  }

  return (
    <div
      title={op.name}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="relative flex aspect-video max-w-sm flex-col items-center justify-center overflow-hidden border border-rule bg-ink-2/60"
    >
      {/* soft accent glow behind the spiral */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(45% 60% at 50% 45%, rgb(163 28 27 / 0.16), transparent 70%), radial-gradient(30% 40% at 62% 60%, rgb(6 17 12 / 0.08), transparent 70%)",
        }}
      />
      <div className="relative grid size-32 place-items-center">
        <div className="absolute inset-0">
          <Spiral progress={pct} innerRadius={26} outerRadius={47} dots={32} turns={1.6} className="size-full" />
        </div>
        <span className="relative font-semibold tabular-nums text-fg">
          <span className="text-2xl">{pct}</span>
          <span className="text-xs text-muted">%</span>
        </span>
      </div>
      <span className="relative mt-1 flex items-center gap-1.5 text-xs text-muted">
        {isVideo ? <Clapperboard className="size-3.5" /> : <ImageIcon className="size-3.5" />}
        {label}
      </span>
      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-border/60">
        <div
          className="h-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function primaryFile(a: AgentArtifactItem) {
  return (
    a.files?.find((f) => f.role === "primary" || f.role === "output") ?? a.files?.[0]
  );
}

export function mediaKind(a: AgentArtifactItem): Attachment["kind"] {
  if (a.media_type) return a.media_type;
  const f = primaryFile(a);
  const mime = f?.mime_type ?? "";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("model/") || /\.(glb|gltf)(\?|$)/i.test(f?.url ?? "")) return "3d";
  return "file";
}

function MediaGrid({
  items,
  onReuse,
}: {
  items: AgentArtifactItem[];
  onReuse: Props["onReuse"];
}) {
  const [zoom, setZoom] = useState<AgentArtifactItem | null>(null);
  const [erasing, setErasing] = useState<string | null>(null);
  const router = useRouter();
  const single = items.length === 1;
  /** Open a studio with this image loaded. */
  const openIn = (studio: "retouch" | "extend", url: string) => router.push(`/${studio}?src=${encodeURIComponent(url)}`);
  return (
    <>
      <div className={clsx("grid gap-2", single ? "max-w-xl grid-cols-1" : "max-w-2xl grid-cols-2")}>
        {items.map((a) => {
          const f = primaryFile(a)!;
          const kind = mediaKind(a);
          const att: Attachment = {
            kind,
            url: f.url,
            mimeType: f.mime_type,
            falArtifactId: a.id,
          };
          return (
            <div key={a.id} className="flex min-w-0 flex-col gap-2">
            <figure className="group relative overflow-hidden border border-rule bg-ink-2">
              {kind === "video" ? (
                <video
                  src={f.url}
                  controls
                  loop
                  playsInline
                  preload="metadata"
                  className="w-full"
                />
              ) : kind === "image" ? (
                <button onClick={() => setZoom(a)} className="block w-full" aria-label="View full size">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt="Generated image" className="w-full" />
                </button>
              ) : kind === "audio" ? (
                <AudioCard url={f.url} />
              ) : kind === "3d" ? (
                <div className="relative">
                  <ModelViewer src={f.url} className="aspect-square w-full" />
                  <span className="absolute top-2 left-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-medium tracking-wide text-white uppercase">
                    3D · drag to rotate
                  </span>
                  <a
                    href={f.url}
                    download
                    onClick={onDownload(f.url, "3d-model")}
                    target="_blank"
                    rel="noreferrer"
                    className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg bg-black/60 text-white hover:bg-black/80"
                    aria-label="Download 3D model"
                    title="Download 3D model"
                  >
                    <Download className="size-3.5" />
                  </a>
                </div>
              ) : (
                <a href={f.url} target="_blank" rel="noreferrer" className="block p-4 text-sm underline">
                  Open file
                </a>
              )}
              {kind === "image" && (
                <figcaption className="pointer-events-none absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                  <IconBtn label="Full size" onClick={() => setZoom(a)}>
                    <Expand className="size-3.5" />
                  </IconBtn>
                  <IconBtn label="Download" href={f.url}>
                    <Download className="size-3.5" />
                  </IconBtn>
                </figcaption>
              )}
              {kind === "video" && (
                <figcaption className="pointer-events-none absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                  <IconBtn label="Refine this" onClick={() => onReuse(att)}>
                    <Wand2 className="size-3.5" />
                  </IconBtn>
                  <IconBtn label="Download" href={f.url}>
                    <Download className="size-3.5" />
                  </IconBtn>
                </figcaption>
              )}
            </figure>
            {kind === "image" && (
              <ImageActionBar
                compact={!single}
                actions={[
                  { label: "Edit", icon: Wand2, run: () => onReuse(att) },
                  { label: "Remove BG", icon: Scissors, run: () => onReuse(att, "Remove the background from this image. Keep the subject exactly as it is, on a clean transparent background.") },
                  { label: "Erase", icon: Eraser, run: () => setErasing(f.url) },
                  { label: "Upscale", icon: ScanLine, run: () => onReuse(att, "Upscale this image 2x and sharpen fine detail without changing anything else.") },
                  { label: "Resize", icon: Frame, run: () => openIn("extend", f.url) },
                  { label: "Retouch", icon: Sparkle, run: () => openIn("retouch", f.url) },
                  { label: "Animate", icon: Film, run: () => onReuse(att, "Animate this image into a short video") },
                ]}
              />
            )}
            </div>
          );
        })}
      </div>
      {zoom && <Lightbox src={primaryFile(zoom)!.url} onClose={() => setZoom(null)} />}
      {erasing && (
        <EraseEditor
          src={erasing}
          onClose={() => setErasing(null)}
          onUseInChat={(url) => onReuse({ kind: "image", url, mimeType: "image/png" })}
        />
      )}
    </>
  );
}

/**
 * What-next actions under a generated image. Chat actions attach the image and
 * prefill a prompt (the user still presses send and sees the cost); Erase opens
 * the brush editor on this image; Resize and Retouch open their studio.
 */
function ImageActionBar({
  actions,
  compact,
}: {
  actions: Array<{ label: string; icon: React.ComponentType<{ className?: string }>; run: () => void }>;
  compact: boolean;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Image actions"
      className="flex max-w-full items-center gap-0.5 self-center overflow-x-auto rounded-xl border border-rule bg-ink-2/90 p-1 [scrollbar-width:none]"
    >
      {actions.map(({ label, icon: Icon, run }) => (
        <button
          key={label}
          onClick={run}
          title={label}
          aria-label={label}
          className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-ivory/80 transition-colors hover:bg-white/[0.06] hover:text-ivory focus-visible:bg-white/[0.06] focus-visible:outline-none"
        >
          <Icon className="size-3.5" />
          {!compact && <span>{label}</span>}
        </button>
      ))}
    </div>
  );
}

/** Audio output: a compact player card with a decorative waveform. */
function AudioCard({ url }: { url: string }) {
  const bars = [6, 12, 9, 16, 11, 18, 8, 14, 10, 17, 7, 13, 9, 15, 6, 12, 10, 16, 8, 11];
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center border border-rule text-gold">
          <Music className="size-5" />
        </span>
        <div aria-hidden className="flex h-8 flex-1 items-center gap-[3px]">
          {bars.map((h, i) => (
            <span key={i} className="w-full rounded-full bg-ivory/25" style={{ height: `${h * 1.6}px` }} />
          ))}
        </div>
        <a
          href={url}
          download
          onClick={onDownload(url, "audio")}
          target="_blank"
          rel="noreferrer"
          className="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel hover:text-fg"
          aria-label="Download audio"
          title="Download audio"
        >
          <Download className="size-4" />
        </a>
      </div>
      <audio src={url} controls className="w-full" />
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  href,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
}) {
  const cls =
    "pointer-events-auto grid size-8 place-items-center rounded-lg bg-black/60 text-white backdrop-blur hover:bg-black/80";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" download onClick={onDownload(href)} className={cls} title={label} aria-label={label}>
      {children}
    </a>
  ) : (
    <button onClick={onClick} className={cls} title={label} aria-label={label}>
      {children}
    </button>
  );
}

function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] grid place-items-center bg-black/90 p-6"
      onClick={onClose}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Generated image, full size" className="max-h-full max-w-full rounded-lg object-contain" />
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        download
        onClick={(e) => {
          e.stopPropagation();
          onDownload(src)(e);
        }}
        className="absolute top-4 right-16 flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20"
      >
        <Download className="size-4" /> Download
      </a>
      <button
        onClick={onClose}
        className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
        aria-label="Close"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}

/** fal.pending_submission: replay the exact saved answer (same body + key). */
function PendingSubmissionNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Notice
      tone="warn"
      action={{
        label: busy ? "Retrying…" : "Retry",
        onClick: () => {
          if (busy) return;
          setBusy(true);
          setError(null);
          onRetry()
            .catch((e: Error) => setError(e.message))
            .finally(() => setBusy(false));
        },
      }}
    >
      Your answer was saved but the next step couldn&apos;t start ({message}).
      {error && <span className="mt-1 block text-danger">{error}</span>}
    </Notice>
  );
}

function Notice({
  tone,
  children,
  action,
}: {
  tone: "warn" | "error";
  children: React.ReactNode;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div
      className={clsx(
        "flex items-start gap-2.5 border border-l-2 px-3.5 py-3 text-sm",
        tone === "error"
          ? "border-rule border-l-crimson-light bg-crimson/[0.06] text-ivory/90"
          : "border-rule border-l-gold/70 bg-white/[0.02] text-stone",
      )}
    >
      <AlertTriangle className={clsx("mt-0.5 size-4 shrink-0", tone === "error" ? "text-crimson-light" : "text-gold")} />
      <div className="flex-1">{children}</div>
      {action && (
        <button
          onClick={action.onClick}
          className="flex shrink-0 items-center gap-1.5 border border-rule px-2.5 py-1 text-xs text-ivory/90 transition-colors hover:border-ivory/40"
        >
          <RotateCw className="size-3" /> {action.label}
        </button>
      )}
    </div>
  );
}
