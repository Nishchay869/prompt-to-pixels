"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStudio } from "@/components/StudioProvider";
import Link from "next/link";
import clsx from "clsx";
import { Photo } from "@/components/landing/primitives";
import { CATEGORIES, PREVIEW_IDS, TEMPLATES, templateImage, type Template } from "./data";
import { TemplateDialog } from "./TemplateDialog";

/**
 * Category tabs + a grid of templates. "full" shows everything (the
 * /templates page); "preview" shows a few with a link to the full page.
 */
export function TemplateGallery({ variant = "full" }: { variant?: "full" | "preview" }) {
  const [category, setCategory] = useState<string>("all");
  const [open, setOpen] = useState<Template | null>(null);
  const router = useRouter();
  const { auth } = useStudio();

  // /templates?t=<id> (e.g. coming back from login) opens that template.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("t");
    const t = id ? TEMPLATES.find((x) => x.id === id) : undefined;
    if (!t) return;
    const timer = setTimeout(() => setOpen(t), 0);
    return () => clearTimeout(timer);
  }, []);

  const use = (t: Template) => {
    if (auth.enabled && auth.loaded && !auth.user) {
      router.push(`/login?next=${encodeURIComponent(`/templates?t=${t.id}`)}`);
      return;
    }
    setOpen(t);
  };

  const list = TEMPLATES.filter((t) => category === "all" || t.category === category);
  // The preview shows variety: one template from each category first.
  const shown =
    variant === "preview"
      ? (category === "all"
          ? PREVIEW_IDS.map((id) => TEMPLATES.find((t) => t.id === id)).filter((t): t is Template => Boolean(t))
          : list
        ).slice(0, 8)
      : list;
  const blurb = CATEGORIES.find((c) => c.id === category)?.blurb ?? "Pick a look. Add your photo. Get it in that style.";

  return (
    <div>
      <div role="tablist" aria-label="Template categories" className="no-scrollbar -mx-1 flex gap-5 overflow-x-auto border-b border-rule px-1">
        {[{ id: "all", label: "All" }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={category === c.id}
            onClick={() => setCategory(c.id)}
            className={clsx(
              "-mb-px shrink-0 border-b py-3 text-[13px] whitespace-nowrap transition-colors",
              category === c.id ? "border-ivory text-ivory" : "border-transparent text-stone hover:text-ivory",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-stone">{blurb}</p>

      <div role="tabpanel" className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
        {shown.map((t) => (
          <button key={t.id} type="button" onClick={() => use(t)} className="group text-left">
            <Photo src={templateImage(t)} hint={`Example for “${t.title}”`} alt={`${t.title} example`} zoom className="aspect-[2/3]" />
            <span className="mt-3 flex items-baseline justify-between gap-2 border-t border-rule pt-2">
              <span className="font-display text-lg leading-tight italic">{t.title}</span>
              <span className="hidden shrink-0 text-[10px] tracking-[0.15em] text-stone uppercase sm:inline">
                {CATEGORIES.find((c) => c.id === t.category)?.label}
              </span>
            </span>
            <span className="mt-1 flex items-center gap-1.5 text-xs text-stone transition-colors group-hover:text-ivory">
              Use this look <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
            </span>
          </button>
        ))}
      </div>

      {variant === "preview" && (
        <div className="mt-12">
          <Link
            href="/templates"
            className="group inline-flex items-center gap-3 border border-ivory/40 px-6 py-3.5 text-[13px] tracking-[0.08em] uppercase hover:border-ivory"
          >
            See all {TEMPLATES.length} templates
            <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </div>
      )}

      {open && <TemplateDialog template={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
