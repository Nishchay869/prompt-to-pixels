"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ImageUp, Menu, RotateCcw } from "lucide-react";
import { useStudio } from "@/components/StudioProvider";
import { modelsFor, pickModel, type ImageModelKind } from "@/lib/image-models";

/** Shared pieces of the studio pages (Enhance, Animate, 3D, Templates). */

/** "← Home" link for page headers. */
export function BackHome({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={clsx(
        "group flex items-center gap-1.5 px-1.5 py-1 text-[13px] text-stone transition-colors hover:text-ivory",
        className,
      )}
    >
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
      Home
    </Link>
  );
}

export function Dropzone({
  onFile,
  onSample,
  inputRef,
  title = "Drop a photo here",
  hint,
  sampleLabel = "Try a sample",
}: {
  onFile: (f: File) => void;
  /** Shows a second button (e.g. "Try a sample") when given. */
  onSample?: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  title?: string;
  hint: string;
  sampleLabel?: string;
}) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
      className={clsx(
        "flex min-h-[340px] flex-col items-center justify-center gap-5 border border-dashed px-6 text-center transition-colors",
        over ? "border-ivory bg-ink-2" : "border-ivory/25",
      )}
    >
      <ImageUp className="size-8 text-stone" strokeWidth={1.2} />
      <p className="font-display text-2xl italic">{title}</p>
      <p className="text-sm text-stone">{hint}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="bg-crimson px-5 py-3 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
        >
          Choose a photo
        </button>
        {onSample && (
          <button
          type="button"
          onClick={onSample}
          className="border border-ivory/40 px-5 py-3 text-[13px] tracking-[0.08em] uppercase hover:border-ivory"
        >
          {sampleLabel}
        </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Natural pixel size of an image URL (object URLs included). */
export function imageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Couldn't read that image."));
    img.src = src;
  });
}

/** Same-tab listeners for useImageModel (the storage event only fires in other tabs). */
const modelListeners = new Set<() => void>();

/**
 * The image model a studio uses, remembered per studio in localStorage.
 * The server render uses the default so hydration matches.
 */
export function useImageModel(kind: ImageModelKind, storageKey: string) {
  const saved = useSyncExternalStore(
    (onChange) => {
      modelListeners.add(onChange);
      window.addEventListener("storage", onChange);
      return () => {
        modelListeners.delete(onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    () => localStorage.getItem(storageKey),
    () => null,
  );
  const choose = (id: string) => {
    localStorage.setItem(storageKey, pickModel(kind, id).id);
    modelListeners.forEach((fn) => fn());
  };
  return [pickModel(kind, saved).id, choose] as const;
}

/** "Model" dropdown for the studios. */
export function ImageModelSelect({
  kind,
  value,
  onChange,
  disabled,
  className,
}: {
  kind: ImageModelKind;
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const current = pickModel(kind, value);
  return (
    <label className={clsx("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", disabled && "opacity-60", className)}>
      <span className="text-stone">Model</span>
      <span className="relative">
        <select
          value={current.id}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="appearance-none border border-rule bg-ink py-1.5 pr-8 pl-3 text-[13px] text-ivory focus:border-ivory/60 focus:outline-none disabled:cursor-not-allowed"
        >
          {modelsFor(kind).map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-stone" />
      </span>
      <span className="text-xs text-stone">{current.note}</span>
    </label>
  );
}

/** A photo the studios work on: a public https URL plus its pixel size. */
export interface StudioImage {
  url: string;
  /** What we display (an object URL while uploading, then the same as url). */
  preview: string;
  width: number;
  height: number;
}

/**
 * Page frame shared by the Collage, Retouch and Extend studios: header with
 * menu, Home and an optional reset, then the editorial title block.
 */
export function StudioShell({
  name,
  eyebrow,
  heading,
  intro,
  onReset,
  resetLabel = "Start over",
  error,
  children,
}: {
  name: string;
  eyebrow: string;
  heading: React.ReactNode;
  intro: string;
  onReset?: () => void;
  resetLabel?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  const { setSidebarOpen } = useStudio();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-ink text-ivory">
      <header className="flex h-14 items-center gap-2 border-b border-rule px-3 md:px-5">
        <button
          onClick={() => setSidebarOpen(true)}
          className="p-1.5 text-stone hover:text-ivory md:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <BackHome />
        <span aria-hidden className="h-4 w-px bg-rule" />
        <h1 className="text-sm">{name}</h1>
        {onReset && (
          <button onClick={onReset} className="ml-auto flex items-center gap-1.5 text-[13px] text-stone hover:text-ivory">
            <RotateCcw className="size-3.5" /> {resetLabel}
          </button>
        )}
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex items-center gap-4 border-t border-rule pt-4 text-[11px] tracking-[0.2em] text-stone uppercase">
          <span className="font-display text-sm tracking-normal text-gold normal-case italic">Studio</span>
          <span>{eyebrow}</span>
        </div>
        <h2 className="mt-8 max-w-3xl font-display text-[2.6rem] leading-[1.02] text-balance sm:text-[3.6rem]">{heading}</h2>
        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-stone">{intro}</p>
        {error && (
          <p role="alert" className="mt-8 border-l-2 border-crimson-light pl-3 text-sm text-crimson-light">
            {error}
          </p>
        )}
        <div className="mt-12">{children}</div>
      </div>
    </div>
  );
}

/** Lines of JSON from a streamed response (the Enhance/Retouch route). */
export async function* readNdjson<T>(body: ReadableStream<Uint8Array>): AsyncGenerator<T> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) yield JSON.parse(line) as T;
    }
  }
  if (buf.trim()) yield JSON.parse(buf) as T;
}

/**
 * The image passed in the URL (?src=…), e.g. from a chat image's "Retouch" or
 * "Extend" button. Resolves its size; null when there is none.
 */
export function useStartImage(onImage: (img: StudioImage) => void) {
  const params = useSearchParams();
  const src = params.get("src");
  useEffect(() => {
    if (!src || !/^https:\/\//.test(src)) return;
    let cancelled = false;
    imageSize(src)
      .then((size) => !cancelled && onImage({ url: src, preview: src, ...size }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Only when the URL changes, not when the callback identity does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
  return Boolean(src);
}
