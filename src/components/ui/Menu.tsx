"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { Check, ChevronDown } from "lucide-react";

export interface MenuItem<T extends string> {
  id: T;
  label: string;
  hint?: string;
  icon?: ReactNode;
}

interface Props<T extends string> {
  label: string;
  value: T | null;
  items: MenuItem<T>[];
  onChange: (id: T | null) => void;
  icon?: ReactNode;
  /** Shown when nothing is selected. */
  placeholder?: string;
  /** Adds a "None" row that clears the selection. */
  clearable?: boolean;
  align?: "left" | "right";
  /** Open upward (composer sits near the bottom of the screen in chats). */
  up?: boolean;
}

/** Compact, keyboard-friendly dropdown used in the composer toolbar. */
export function Menu<T extends string>({
  label,
  value,
  items,
  onChange,
  icon,
  placeholder,
  clearable,
  align = "left",
  up,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = items.find((i) => i.id === value);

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

  const pick = (id: T | null) => {
    onChange(id);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          "flex h-8 items-center gap-1.5 px-2.5 text-[13px] transition-colors",
          value ? "bg-white/[0.06] text-ivory" : "text-stone hover:bg-white/[0.03] hover:text-ivory",
        )}
      >
        {current?.icon ?? icon}
        <span>{current?.label ?? placeholder ?? label}</span>
        <ChevronDown className={clsx("size-3 opacity-60 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className={clsx(
            "absolute z-30 max-h-80 w-60 overflow-y-auto border border-rule bg-ink-2 p-1 shadow-2xl shadow-black/70",
            up ? "bottom-full mb-2" : "top-full mt-2",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {clearable && (
            <MenuRow selected={value === null} onClick={() => pick(null)} label="None" hint="No preset" />
          )}
          {items.map((i) => (
            <MenuRow
              key={i.id}
              selected={i.id === value}
              onClick={() => pick(i.id)}
              label={i.label}
              hint={i.hint}
              icon={i.icon}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function MenuRow({
  selected,
  onClick,
  label,
  hint,
  icon,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <li role="option" aria-selected={selected}>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-sm text-ivory/90 transition-colors hover:bg-white/[0.04]"
      >
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block">{label}</span>
          {hint && <span className="block truncate text-xs text-stone">{hint}</span>}
        </span>
        {selected && <Check className="size-3.5 text-gold" />}
      </button>
    </li>
  );
}
