"use client";

import { Menu } from "lucide-react";
import { useStudio } from "@/components/StudioProvider";
import { BackHome } from "@/components/studio/shared";
import { TemplateGallery } from "./TemplateGallery";
import { TEMPLATES, CATEGORIES } from "./data";

/** /templates: every prompt template, by category. */
export function TemplatesPage() {
  const { setSidebarOpen } = useStudio();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-ink text-ivory">
      <header className="flex h-14 items-center gap-2 border-b border-rule px-3 md:px-5">
        <button onClick={() => setSidebarOpen(true)} className="p-1.5 text-stone hover:text-ivory md:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <BackHome />
        <span aria-hidden className="h-4 w-px bg-rule" />
        <h1 className="text-sm">Templates</h1>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex items-center gap-4 border-t border-rule pt-4 text-[11px] tracking-[0.2em] text-stone uppercase">
          <span className="font-display text-sm tracking-normal text-crimson-light normal-case italic">Library</span>
          <span>
            {TEMPLATES.length} templates · {CATEGORIES.length} categories
          </span>
        </div>
        <h2 className="mt-8 max-w-3xl font-display text-[2.6rem] leading-[1.02] text-balance sm:text-[3.6rem]">
          Pick a look. <em className="text-ivory/85 italic">Add your photo.</em>
        </h2>
        <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-stone">
          Each template is a finished edit with its prompt already written. Choose one, upload your own photo, and
          get it in the same style in about half a minute.
        </p>
        <div className="mt-12">
          <TemplateGallery />
        </div>
      </div>
    </div>
  );
}
