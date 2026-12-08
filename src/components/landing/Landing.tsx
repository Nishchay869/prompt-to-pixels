"use client";

import Link from "next/link";
import { BeforeAfter } from "./BeforeAfter";
import { Pricing } from "./Pricing";
import { Steps } from "./Steps";
import { TemplateGallery } from "@/components/templates/TemplateGallery";
import { CtaButton, Headline, Photo, Reveal, SectionMark } from "./primitives";
import { faqs, finalCta, photos } from "./content";

/**
 * The visitor landing page under the hero: six calm sections.
 * Copy and photo slots live in ./content.ts.
 */
export function Landing({ onStart }: { onStart: () => void }) {
  return (
    <div className="mt-24 space-y-28 sm:mt-48 sm:space-y-56">
      <Steps />
      <Templates />
      <Tools />
      <Pricing onStart={onStart} />
      <Faq />
      <Closing onStart={onStart} />
      <Footer />
    </div>
  );
}

export const LANDING_NAV = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#templates", label: "Templates" },
  { href: "#tools", label: "Tools" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "Questions" },
];

// ---------------------------------------------------------------------------

/** Prompt templates: pick a look, add your photo. */
function Templates() {
  return (
    <section id="templates" className="scroll-mt-20" aria-labelledby="templates-title">
      <SectionMark n="02" label="Templates" />
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <Headline id="templates-title" italic="on your own photo.">Love a look? Get it</Headline>
        <p className="max-w-sm text-[17px] leading-relaxed text-stone">
          Every template comes with its prompt already written. Pick one, add your photo, and get the same style:
          posters, selfie edits, film looks, anime and more.
        </p>
      </div>
      <TemplateGallery variant="preview" />
    </section>
  );
}

/** The three other studios in one section, one card each. */
function Tools() {
  return (
    <section id="tools" className="scroll-mt-20" aria-labelledby="tools-title">
      <SectionMark n="03" label="The tools" />
      <div className="mb-16 flex flex-wrap items-end justify-between gap-8">
        <Headline id="tools-title" italic="beyond the photoshoot.">Three more ways to create,</Headline>
        <p className="max-w-sm text-[17px] leading-relaxed text-stone">
          Improve a photo you already have, bring a still to life, or turn an idea into a 3D object.
        </p>
      </div>
      <div className="grid gap-x-8 gap-y-16 md:grid-cols-3">
        <ToolCard
          n="01"
          title="Enhance a photo"
          body="Fix the light, clean the background, upscale to print."
          href="/enhance"
          media={<BeforeAfter labels={["Before", "After"]} />}
        />
        <ToolCard
          n="02"
          title="Photo to video"
          body="Any photo, anime picture or drawing, moving in seconds."
          href="/animate"
          media={
            <div className="relative aspect-[4/5] overflow-hidden bg-ink-2">
              <Photo {...photos.eyewear} imgClassName="animate-drift" className="absolute! inset-0" />
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-ink/80 to-transparent p-4 pt-12 text-xs text-ivory">
                <span aria-hidden className="grid size-7 place-items-center rounded-full border border-ivory/70">▶</span>
                <span className="relative h-px flex-1 bg-ivory/30">
                  <span className="animate-timeline absolute inset-y-0 left-0 bg-ivory" />
                </span>
                <span className="tabular-nums">0:05</span>
              </div>
            </div>
          }
        />
        <ToolCard
          n="03"
          title="3D object video"
          body="Say an idea, get a 3D model and a video of it turning."
          href="/3d"
          media={
            // Placeholder visual until a real turntable made with the 3D studio
            // replaces it (the earlier promo clip is still in public/landing/).
            <div className="relative grid aspect-[4/5] place-items-center overflow-hidden bg-ink-2">
              <div aria-hidden className="turntable-stage">
                <div className="turntable-spin">
                  {["front", "back", "left", "right", "top", "bottom"].map((f) => (
                    <span key={f} className={`turntable-face turntable-${f}`} />
                  ))}
                </div>
              </div>
              <div aria-hidden className="absolute bottom-[22%] h-5 w-2/5 rounded-[50%] bg-black/60 blur-md" />
              <p className="absolute top-4 left-4 text-[10px] tracking-[0.2em] text-stone uppercase">Turntable · 0:06</p>
            </div>
          }
        />
      </div>
    </section>
  );
}

function ToolCard({ n, title, body, href, media }: { n: string; title: string; body: string; href: string; media: React.ReactNode }) {
  return (
    <Reveal>
      {media}
      <div className="mt-5 border-t border-rule pt-4">
        <p className="flex items-baseline gap-3">
          <span className="font-display text-gold italic">{n}</span>
          <span className="font-display text-2xl italic">{title}</span>
        </p>
        <p className="mt-2 text-[16px] leading-relaxed text-stone">{body}</p>
        <Link href={href} className="group mt-4 inline-flex items-center gap-2 text-[13px] tracking-[0.08em] text-ivory uppercase">
          Open
          <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
        </Link>
      </div>
    </Reveal>
  );
}

function Faq() {
  return (
    <section id="faq" className="scroll-mt-20" aria-labelledby="faq-title">
      <SectionMark n="05" label="Questions" />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Headline id="faq-title" italic="asked.">Often</Headline>
          <p className="mt-6 max-w-xs text-[17px] leading-relaxed text-stone">
            Anything else, write to us and a person will answer.
          </p>
        </div>
        <div className="border-b border-rule lg:col-span-7 lg:col-start-6">
          {faqs.map((f) => (
            <details key={f.q} className="faq group border-t border-rule" name="faq">
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 py-5 text-[17px] text-ivory/90 hover:text-ivory [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="font-display text-xl text-stone transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="faq-body max-w-xl pb-6 text-[17px] leading-relaxed text-stone">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Closing({ onStart }: { onStart: () => void }) {
  return (
    <section aria-labelledby="closing" className="border-t border-rule pt-20 text-center">
      <Headline id="closing" italic={finalCta.titleItalic} className="mx-auto max-w-3xl sm:text-[4.5rem]">
        {finalCta.title}
      </Headline>
      <p className="mt-6 text-stone">{finalCta.body}</p>
      <div className="mt-10">
        <CtaButton onClick={onStart}>Start a shoot</CtaButton>
      </div>
    </section>
  );
}

function Footer() {
  const links = [
    ["How it works", "#how-it-works"],
    ["Pricing", "#pricing"],
    ["Questions", "#faq"],
    ["Terms", "/terms"],
    ["Privacy", "/privacy"],
  ];
  return (
    <footer className="border-t border-rule pt-10 pb-6">
      <p className="font-display text-[11vw] leading-none tracking-[-0.03em] whitespace-nowrap text-ivory/90 lg:text-[7.5rem]">
        Prompt to <em className="text-gold italic">Pixel</em>
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-6 text-sm text-stone">
        <p>On-model photography for fashion, without the studio.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-6">
          {links.map(([label, href]) => (
            <a key={href} href={href} className="hover:text-ivory">
              {label}
            </a>
          ))}
        </nav>
      </div>
      <p className="mt-8 text-xs text-stone/70">© 2026 Prompt to Pixel</p>
    </footer>
  );
}
