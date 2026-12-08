"use client";

import { useState, useSyncExternalStore } from "react";
import clsx from "clsx";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ImageUp } from "lucide-react";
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
