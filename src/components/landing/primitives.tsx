"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";

/** Fades content in the first time it scrolls into view. No stagger, no lift. */
export function Reveal({
  children,
  className,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "section" | "figure";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return (
    <Tag ref={ref as React.Ref<never>} data-shown={shown} className={clsx("reveal", className)}>
      {children}
    </Tag>
  );
}

/** Magazine-style section opener: a hairline with the number and the label. */
export function SectionMark({ n, label, placeholder }: { n: string; label: string; placeholder?: boolean }) {
  return (
    <div className="mb-10 flex items-center gap-4 border-t border-rule pt-4 text-[11px] tracking-[0.2em] text-stone uppercase sm:mb-14">
      <span className="font-display text-sm tracking-normal text-crimson-light normal-case italic">No. {n}</span>
      <span>{label}</span>
      {placeholder && <PlaceholderChip />}
    </div>
  );
}

/** Serif display headline. `italic` renders as the second, italic line. */
export function Headline({
  children,
  italic,
  className,
  as: Tag = "h2",
  id,
}: {
  children: React.ReactNode;
  italic?: React.ReactNode;
  className?: string;
  as?: "h2" | "h3" | "p";
  id?: string;
}) {
  return (
    <Tag
      id={id}
      className={clsx(
        "font-display text-[2.4rem] leading-[1.02] font-normal tracking-[-0.01em] text-balance text-ivory sm:text-[3.4rem]",
        className,
      )}
    >
      {children}
      {italic && (
        <>
          {" "}
          <em className="text-ivory/85 italic">{italic}</em>
        </>
      )}
    </Tag>
  );
}

/** Marks content that must be replaced with real data before launch. */
export function PlaceholderChip({ className }: { className?: string }) {
  return (
    <span
      title="Placeholder content: replace it in src/components/landing/content.ts"
      className={clsx(
        "inline-flex items-center border border-dashed border-amber-400/60 px-1.5 py-0.5 text-[9px] font-medium tracking-[0.15em] text-amber-300/90 uppercase",
        className,
      )}
    >
      Placeholder
    </span>
  );
}

/**
 * A photo from /public/landing. Fades in once decoded; while the file is
 * missing it renders an empty frame naming the file to add.
 */
export function Photo({
  src,
  hint,
  alt,
  className,
  imgClassName,
  priority,
  zoom,
  position,
}: {
  src: string;
  hint: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
  /** Above-the-fold image: load eagerly with high priority. */
  priority?: boolean;
  /** Slow scale-up on hover of the nearest `.group`. */
  zoom?: boolean;
  /** CSS object-position, e.g. "50% 20%". */
  position?: string;
}) {
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  return (
    <div className={clsx("relative overflow-hidden bg-ink-2", className)}>
      {state === "missing" ? (
        <div className="absolute inset-0 flex flex-col justify-end gap-1 border border-rule p-3 text-[10px] leading-snug text-stone">
          <span className="font-mono text-ivory/60">public{src}</span>
          <span>{hint}</span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt ?? hint}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          // An SSR'd image can finish (or fail) before hydration: check on attach.
          ref={(el) => {
            if (!el?.complete) return;
            setState(el.naturalWidth ? "ready" : "missing");
          }}
          onLoad={() => setState("ready")}
          onError={() => setState("missing")}
          style={position ? { objectPosition: position } : undefined}
          className={clsx(
            "absolute inset-0 size-full object-cover transition-[opacity,scale] duration-[1200ms] ease-out",
            state === "ready" ? "opacity-100" : "opacity-0",
            zoom && "group-hover:scale-[1.04]",
            imgClassName,
          )}
        />
      )}
    </div>
  );
}

/** Ivory, square-cornered button used by every landing CTA. */
export function CtaButton({
  onClick,
  children,
  variant = "solid",
  className,
}: {
  onClick: () => void;
  children: React.ReactNode;
  variant?: "solid" | "outline";
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "group inline-flex items-center gap-3 px-6 py-3.5 text-[13px] tracking-[0.08em] uppercase transition-colors",
        variant === "solid"
          ? "bg-crimson text-ivory hover:bg-crimson-hover"
          : "border border-ivory/40 text-ivory hover:border-ivory",
        className,
      )}
    >
      {children}
      <span aria-hidden className="transition-transform group-hover:translate-x-1">
        →
      </span>
    </button>
  );
}
