"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import clsx from "clsx";
import {
  ArrowUp,
  FileAudio,
  Film,
  Box,
  Clapperboard,
  Gauge,
  Music,
  ImageIcon,
  Link2,
  ListChecks,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { Menu } from "@/components/ui/Menu";
import { ModelPanel } from "./ModelPanel";
import {
  DEFAULT_OPTIONS,
  INTENTS,
  QUALITIES,
  STYLES,
  type ComposeOptions,
  type Intent,
  type Quality,
} from "@/lib/presets";
import { useStudio } from "@/components/StudioProvider";
import { kindOf, uploadFile } from "@/lib/upload";
import type { Attachment } from "@/lib/types";

const MEDIA_URL_RE =
  /^https?:\/\/\S+\.(png|jpe?g|webp|gif|avif|mp4|mov|webm|m4v|mp3|wav)(\?\S*)?$/i;

interface Uploading {
  id: string;
  name: string;
  previewUrl: string;
  kind: Attachment["kind"];
  error?: string;
}

export interface ComposerHandle {
  setText: (text: string) => void;
  openFilePicker: () => void;
  setOptions: (patch: Partial<ComposeOptions>) => void;
}

const INTENT_ICON: Record<Intent, React.ReactNode> = {
  auto: <Sparkles className="size-3.5" />,
  image: <ImageIcon className="size-3.5" />,
  video: <Clapperboard className="size-3.5" />,
  audio: <Music className="size-3.5" />,
  "3d": <Box className="size-3.5" />,
};

interface Props {
  onSubmit: (text: string, attachments: Attachment[], options: ComposeOptions) => void;
  onStop?: () => void;
  busy: boolean;
  canStop: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  /** "hero" is the large landing composer; "dock" sits under a chat. */
  variant?: "hero" | "dock";
}

export const PromptComposer = forwardRef<ComposerHandle, Props>(function PromptComposer(
  { onSubmit, onStop, busy, canStop, placeholder, autoFocus, variant = "dock" },
  ref,
) {
  const { attachments, setAttachments, registerFocus } = useStudio();
  const [text, setText] = useState("");
  const [uploads, setUploads] = useState<Uploading[]>([]);
  const [dragging, setDragging] = useState(false);
  const [urlSuggestion, setUrlSuggestion] = useState<string | null>(null);
  const [options, setOptionsState] = useState<ComposeOptions>(DEFAULT_OPTIONS);
  const hero = variant === "hero";
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const focus = useCallback(() => textareaRef.current?.focus(), []);
  useEffect(() => registerFocus(focus), [registerFocus, focus]);

  // Autofocus only with a mouse/trackpad. On touch screens a focused field
  // makes the browser scroll back to it whenever the address bar resizes the
  // viewport, which yanked phones back to the top of the page; it can also
  // pop the keyboard up unasked.
  useEffect(() => {
    if (!autoFocus || !window.matchMedia?.("(pointer: fine)").matches) return;
    textareaRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  useImperativeHandle(ref, () => ({
    setText: (t) => {
      setText(t);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(t.length, t.length);
      });
    },
    openFilePicker: () => fileRef.current?.click(),
    setOptions: (patch) => setOptionsState((o) => ({ ...o, ...patch })),
  }));

  // Auto-grow the textarea.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [text]);

  // Offer to attach a pasted direct media link.
  useEffect(() => {
    const url = text.trim().split(/\s+/).find((w) => MEDIA_URL_RE.test(w));
    setUrlSuggestion(url && !attachments.some((a) => a.url === url) ? url : null);
  }, [text, attachments]);

  const addFiles = useCallback(
    async (files: File[]) => {
      const media = files.filter((f) => /^(image|video|audio)\//.test(f.type));
      if (!media.length) return;
      await Promise.all(
        media.map(async (file) => {
          const id = crypto.randomUUID();
          const previewUrl = URL.createObjectURL(file);
          setUploads((u) => [...u, { id, name: file.name, previewUrl, kind: kindOf(file.type) }]);
          try {
            const att = await uploadFile(file);
            setAttachments((prev) => [...prev, att].slice(-8));
            setUploads((u) => u.filter((x) => x.id !== id));
            URL.revokeObjectURL(previewUrl);
          } catch (e) {
            setUploads((u) =>
              u.map((x) => (x.id === id ? { ...x, error: (e as Error).message } : x)),
            );
          }
        }),
      );
    },
    [setAttachments],
  );

  function attachUrl(url: string) {
    const ext = url.split("?")[0].split(".").pop()!.toLowerCase();
    const kind: Attachment["kind"] = /mp4|mov|webm|m4v/.test(ext)
      ? "video"
      : /mp3|wav/.test(ext)
        ? "audio"
        : "image";
    setAttachments((prev) => [...prev, { kind, url, name: url.split("/").pop() }]);
    setText((t) => t.replace(url, "").replace(/\s{2,}/g, " ").trim());
  }

  const uploading = uploads.some((u) => !u.error);
  const canSend = !busy && !uploading && (text.trim().length > 0 || attachments.length > 0);

  function submit() {
    if (!canSend) return;
    onSubmit(text.trim(), attachments, options);
    setText("");
    setAttachments(() => []);
    setUploads([]);
  }

  return (
    <div
      className={clsx(
        "relative z-20",
        // The landing hero uses the editorial look: hairline frame, square corners.
        hero
          ? "border border-ivory/10 transition-colors duration-300 hover:border-ivory/20 focus-within:border-ivory/30"
          : "ring-aurora rounded-[22px] p-px",
        dragging && "ring-2 ring-accent",
      )}
    >
    <div
      className={clsx("relative backdrop-blur", hero ? "bg-ink-2/90" : "rounded-[21px] bg-panel/95")}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void addFiles([...e.dataTransfer.files]);
      }}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[21px] bg-panel/90 text-sm font-medium text-accent">
          Drop images or videos to use them
        </div>
      )}

      {(attachments.length > 0 || uploads.length > 0) && (
        <div className="flex flex-wrap gap-2 px-3 pt-3">
          {attachments.map((a) => (
            <Chip
              key={a.url}
              kind={a.kind}
              src={a.url}
              label={a.falArtifactId ? "From creations" : a.name}
              onRemove={() => setAttachments((prev) => prev.filter((p) => p.url !== a.url))}
            />
          ))}
          {uploads.map((u) => (
            <Chip
              key={u.id}
              kind={u.kind}
              src={u.previewUrl}
              label={u.error ?? "Uploading…"}
              loading={!u.error}
              error={Boolean(u.error)}
              onRemove={() => setUploads((x) => x.filter((y) => y.id !== u.id))}
            />
          ))}
        </div>
      )}

      {urlSuggestion && (
        <button
          onClick={() => attachUrl(urlSuggestion)}
          className="mx-3 mt-3 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-lg border border-dashed border-border px-3 py-1.5 text-xs text-muted hover:border-accent hover:text-fg"
        >
          <Link2 className="size-3.5 shrink-0" />
          <span className="truncate">Attach linked media: {urlSuggestion}</span>
        </button>
      )}

      <textarea
        ref={textareaRef}
        value={text}
        rows={1}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        onPaste={(e) => {
          const files = [...e.clipboardData.files];
          if (files.length) {
            e.preventDefault();
            void addFiles(files);
          }
        }}
        placeholder={placeholder ?? "Describe what you want to create or change…"}
        aria-label="Prompt"
        className={clsx(
          "block max-h-60 w-full resize-none bg-transparent px-5 pt-4 pb-2 text-[15px] leading-6 outline-none placeholder:text-muted/70",
          hero && "min-h-[104px]",
        )}
      />

      {/* On narrow screens the right-hand group wraps onto its own row rather
          than squeezing the left group into a vertical stack. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*,audio/*"
            multiple
            hidden
            onChange={(e) => {
              void addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="grid size-8 place-items-center rounded-full border border-border text-muted hover:border-accent hover:text-fg"
            aria-label="Add images or videos"
            title="Add images or videos"
          >
            <Plus className="size-4" />
          </button>
          <Menu
            label="Output"
            value={options.intent === "auto" ? null : options.intent}
            placeholder="Auto"
            icon={INTENT_ICON.auto}
            up={!hero}
            items={INTENTS.filter((i) => i.id !== "auto").map((i) => ({
              id: i.id,
              label: i.label,
              hint: i.hint,
              icon: INTENT_ICON[i.id],
            }))}
            clearable
            onChange={(id) => setOptionsState((o) => ({ ...o, intent: (id ?? "auto") as Intent }))}
          />
          <Menu
            label="Style"
            value={options.styleId}
            placeholder="Style"
            icon={<Palette className="size-3.5" />}
            up={!hero}
            clearable
            items={STYLES.map((st) => ({
              id: st.id,
              label: st.label,
              icon: (
                <span
                  aria-hidden
                  className="size-4 shrink-0 rounded-full"
                  style={{ background: `linear-gradient(135deg, ${st.swatch[0]}, ${st.swatch[1]})` }}
                />
              ),
            }))}
            onChange={(id) => setOptionsState((o) => ({ ...o, styleId: id }))}
          />
          <button
            type="button"
            aria-pressed={Boolean(options.reviewPlan)}
            onClick={() => setOptionsState((o) => ({ ...o, reviewPlan: !o.reviewPlan }))}
            title="Review and edit the agent's plan before it generates anything"
            className={clsx(
              "flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] transition-colors",
              options.reviewPlan ? "bg-accent/15 text-fg" : "text-muted hover:bg-panel-2 hover:text-fg",
            )}
          >
            <ListChecks className="size-3.5" />
            <span className="hidden sm:inline">Plan first</span>
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <ModelPanel
            options={options}
            up={!hero}
            onChange={(patch) => setOptionsState((o) => ({ ...o, ...patch }))}
          />
          <Menu
            label="Quality"
            value={options.quality === "standard" ? null : options.quality}
            placeholder="Standard"
            icon={<Gauge className="size-3.5" />}
            align="right"
            up={!hero}
            items={QUALITIES.filter((q) => q.id !== "standard").map((q) => ({
              id: q.id,
              label: q.label,
              hint: q.brief,
            }))}
            clearable
            onChange={(id) =>
              setOptionsState((o) => ({ ...o, quality: (id ?? "standard") as Quality }))
            }
          />

        {busy && canStop ? (
          <button
            onClick={onStop}
            className="grid size-9 place-items-center rounded-full bg-fg text-bg hover:opacity-90"
            aria-label="Stop generating"
            title="Stop"
          >
            <Square className="size-3.5 fill-current" />
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={!canSend}
            className={clsx(
              "grid size-9 place-items-center transition-opacity disabled:opacity-25 disabled:shadow-none",
              hero ? "bg-crimson text-ivory" : "bg-aurora rounded-full text-accent-fg shadow-lg shadow-accent/20",
            )}
            aria-label="Send"
            title={uploading ? "Waiting for uploads…" : "Send (Enter)"}
          >
            {busy || uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ArrowUp className="size-4" />
            )}
          </button>
        )}
        </div>
      </div>
    </div>
    </div>
  );
});

function Chip({
  kind,
  src,
  label,
  loading,
  error,
  onRemove,
}: {
  kind: Attachment["kind"];
  src: string;
  label?: string;
  loading?: boolean;
  error?: boolean;
  onRemove: () => void;
}) {
  return (
    <div
      className={clsx(
        "group relative flex max-w-56 items-center gap-2 rounded-lg border bg-panel-2 p-1 pr-2 text-xs",
        error ? "border-danger text-danger" : "border-border text-muted",
      )}
    >
      <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-border">
        {kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="size-full object-cover" />
        ) : kind === "video" ? (
          <>
            <video src={src} muted preload="metadata" className="size-full object-cover" />
            <Film className="absolute right-0.5 bottom-0.5 size-3 text-white drop-shadow" />
          </>
        ) : (
          kind === "3d" ? (
            <Box className="m-auto mt-2.5 size-5" />
          ) : (
            <FileAudio className="m-auto mt-2.5 size-5" />
          )
        )}
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-black/40">
            <Loader2 className="size-4 animate-spin text-white" />
          </div>
        )}
      </div>
      <span className="truncate">{label ?? kind}</span>
      <button
        onClick={onRemove}
        className="ml-auto rounded p-0.5 hover:bg-border hover:text-fg"
        aria-label="Remove attachment"
      >
        <X className="size-3" />
      </button>
    </div>
  );
}
