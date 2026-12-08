"use client";

import { Fragment } from "react";
import clsx from "clsx";
import { BeforeAfter } from "./BeforeAfter";
import { Pricing } from "./Pricing";
import { Steps } from "./Steps";
import { CtaButton, Headline, Photo, PlaceholderChip, Reveal, SectionMark } from "./primitives";
import {
  PLACEHOLDERS,
  audiences,
  categories,
  faqs,
  features,
  finalCta,
  flow,
  impact,
  included,
  photos,
  stats,
  testimonials,
  thenVsNow,
} from "./content";

/**
 * Editorial landing sections shown under the hero prompt box on the home page.
 * Copy and photo slots live in ./content.ts.
 */
export function Landing({ onStart }: { onStart: () => void }) {
  return (
    <div className="mt-28 space-y-32 sm:mt-40 sm:space-y-44">
      <Steps />
      <Stats />
      <Method />
      <Craft />
      <ThenAndNow onStart={onStart} />
      <Accessories />
      <Difference />
      <Quotes />
      <Pricing onStart={onStart} />
      <Faq />
      <Closing onStart={onStart} />
      <Footer />
    </div>
  );
}

export const LANDING_NAV = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "The work" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "Questions" },
];

// ---------------------------------------------------------------------------

function Stats() {
  return (
    <Reveal as="section" className="border-y border-rule">
      <h2 className="sr-only">In numbers</h2>
      {PLACEHOLDERS.stats && <PlaceholderChip className="mt-3" />}
      <dl className="grid grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={clsx(
              "flex flex-col py-8",
              i % 2 === 1 && "border-l border-rule pl-6",
              i === 2 && "lg:border-l lg:border-rule lg:pl-6",
            )}
          >
            <dt className="order-2 mt-2 text-xs tracking-[0.15em] text-stone uppercase">{s.label}</dt>
            <dd className="font-display text-5xl text-ivory tabular-nums sm:text-6xl">{s.value}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-rule py-6 font-display text-2xl leading-snug text-ivory/90 italic sm:text-3xl">
        Used by{" "}
        {audiences.map((a, i) => (
          <Fragment key={a}>
            <span className="not-italic">{a}</span>
            {i < audiences.length - 2 ? ", " : i === audiences.length - 2 ? " and " : "."}
          </Fragment>
        ))}
      </p>
      <div className="flex flex-wrap items-center gap-x-10 gap-y-4 border-t border-rule py-6">
        {PLACEHOLDERS.logos && <PlaceholderChip />}
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="text-sm tracking-[0.2em] text-stone/70 uppercase">
            [Logo {i + 1}]
          </span>
        ))}
      </div>
    </Reveal>
  );
}

/** Garment + model + setting = frame, set as a typographic equation. */
function Method() {
  return (
    <section aria-labelledby="method">
      <SectionMark n="02" label="The method" />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Headline id="method" italic="One picture out.">Three things in.</Headline>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-stone">
            No prompt engineering. Pick a model, show the garment, name the place. The rest is handled for you.
          </p>
        </div>
        <Reveal className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-3 lg:col-span-8 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1.4fr]">
          {flow.inputs.map((inp, i) => (
            <Fragment key={inp.label}>
              <figure>
                <Photo {...inp.photo} className="aspect-square" />
                <figcaption className="mt-2 text-xs text-stone">{inp.label}</figcaption>
              </figure>
              <span
                aria-hidden
                className={clsx("pb-6 font-display text-3xl text-stone", i === 2 && "col-span-5 text-center lg:col-span-1")}
              >
                {i < 2 ? "+" : "="}
              </span>
            </Fragment>
          ))}
          <figure className="col-span-5 lg:col-span-1">
            <Photo {...flow.output.photo} className="aspect-[4/5]" />
            <figcaption className="mt-2 text-xs text-stone">{flow.output.label}</figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}

/** A magazine spread: one tall photo, numbered notes beside it. */
function Craft() {
  return (
    <section id="features" className="scroll-mt-20" aria-labelledby="craft">
      <SectionMark n="03" label="The work" />
      <div className="grid gap-12 lg:grid-cols-12">
        <Reveal className="group lg:col-span-5">
          <Photo {...photos.feature} zoom className="aspect-[3/4]" />
        </Reveal>
        <div className="lg:col-span-6 lg:col-start-7">
          <Headline id="craft" italic="not a sticker on a mannequin.">A photograph,</Headline>
          <div className="mt-12 grid gap-x-10 gap-y-9 sm:grid-cols-2">
            {features.map((f, i) => (
              <div key={f.title}>
                <p className="font-display text-sm text-clay italic">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-1 text-[17px] text-ivory">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 border-t border-rule pt-6">
            <p className="text-xs tracking-[0.15em] text-stone uppercase">Also included</p>
            <p className="mt-3 text-[15px] leading-loose text-ivory/80">{included.join(" · ")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ThenAndNow({ onStart }: { onStart: () => void }) {
  return (
    <section aria-labelledby="then-now">
      <SectionMark n="04" label="Then and now" />
      <Headline id="then-now" italic="versus one photo of the garment." className="max-w-3xl">
        A three-week shoot,
      </Headline>
      <Reveal className="mt-14">
        <table className="w-full text-left">
          <thead>
            <tr className="text-xs tracking-[0.15em] text-stone uppercase">
              <th scope="col" className="w-[18%] pb-4 font-normal" />
              <th scope="col" className="pb-4 font-normal">A studio shoot</th>
              <th scope="col" className="pb-4 font-normal text-ivory">GoStudio</th>
            </tr>
          </thead>
          <tbody>
            {thenVsNow.map((r) => (
              <tr key={r.label} className="border-t border-rule align-baseline">
                <th scope="row" className="py-5 pr-4 font-display text-lg font-normal italic">
                  {r.label}
                </th>
                <td className="py-5 pr-6 text-[15px] text-stone line-through decoration-stone/40">{r.then}</td>
                <td className="py-5 text-[15px] text-ivory">{r.now}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>
      <div className="mt-10">
        <CtaButton onClick={onStart} variant="outline">
          Try it on one garment
        </CtaButton>
      </div>
    </section>
  );
}

/** Lookbook row: four tall frames, captions underneath. */
function Accessories() {
  return (
    <section aria-labelledby="accessories">
      <SectionMark n="05" label="Accessories" />
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Headline id="accessories" italic="not only the dress.">Style the whole look,</Headline>
        <p className="max-w-xs text-[15px] leading-relaxed text-stone">
          Add sunglasses, a bag, shoes or a hat to any shoot. Each is placed, scaled and lit like it was there on the day.
        </p>
      </div>
      <Reveal className="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
        {categories.map((c, i) => (
          <figure key={c.title} className={clsx("group", i % 2 && "lg:mt-16")}>
            <Photo {...c.photo} zoom className="aspect-[3/4]" />
            <figcaption className="mt-3 flex items-baseline justify-between border-t border-rule pt-2">
              <span className="font-display text-lg italic">{c.title}</span>
              <span className="text-xs text-stone">{String(i + 1).padStart(2, "0")}</span>
            </figcaption>
          </figure>
        ))}
      </Reveal>
    </section>
  );
}

function Difference() {
  return (
    <section aria-labelledby="difference">
      <SectionMark n="06" label="Before and after" />
      <div className="grid gap-14 lg:grid-cols-12">
        <Reveal className="lg:col-span-6">
          <BeforeAfter />
          <p className="mt-3 text-xs text-stone">Drag to compare. Same garment, no studio.</p>
        </Reveal>
        <div className="lg:col-span-5 lg:col-start-8">
          <Headline id="difference" italic="to the product page.">From the packing table</Headline>
          <ul className="mt-12 border-b border-rule">
            {impact.map((p) => (
              <li key={p.title} className="border-t border-rule py-5">
                <h3 className="text-[17px] text-ivory">{p.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-stone">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** One large pull quote, two smaller ones. */
function Quotes() {
  const [lead, ...rest] = testimonials;
  return (
    <section id="customer-stories" aria-label="What customers say" className="scroll-mt-20">
      {PLACEHOLDERS.testimonials && <PlaceholderChip className="mb-6" />}
      <Reveal as="figure" className="max-w-4xl">
        <blockquote className="font-display text-3xl leading-tight text-ivory italic sm:text-[2.75rem]">
          “{lead.quote}”
        </blockquote>
        <figcaption className="mt-6 text-sm text-stone">
          <span className="text-ivory">{lead.name}</span>, {lead.role}
        </figcaption>
      </Reveal>
      <div className="mt-16 grid gap-10 border-t border-rule pt-10 sm:grid-cols-2">
        {rest.map((t, i) => (
          <figure key={i}>
            <blockquote className="font-display text-xl leading-snug text-ivory/90 italic">“{t.quote}”</blockquote>
            <figcaption className="mt-4 text-sm text-stone">
              <span className="text-ivory">{t.name}</span>, {t.role}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="scroll-mt-20" aria-labelledby="faq-title">
      <SectionMark n="08" label="Questions" />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Headline id="faq-title" italic="asked.">Often</Headline>
          <p className="mt-6 max-w-xs text-[15px] leading-relaxed text-stone">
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
              <p className="faq-body max-w-xl pb-6 text-[15px] leading-relaxed text-stone">{f.a}</p>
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
      <p className="font-display text-[18vw] leading-none tracking-[-0.03em] text-ivory/90 lg:text-[11rem]">GoStudio</p>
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
      <p className="mt-8 text-xs text-stone/70">© 2026 GoStudio</p>
    </footer>
  );
}
