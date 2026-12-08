"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { BeforeAfter } from "./BeforeAfter";
import { Pricing } from "./Pricing";
import { Steps } from "./Steps";
import { TemplateGallery } from "@/components/templates/TemplateGallery";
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
      <Templates />
      <EnhanceTeaser />
      <AnimateTeaser />
      <Object3dTeaser />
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
  { href: "#templates", label: "Templates" },
  { href: "#enhance", label: "Enhance" },
  { href: "#photo-to-video", label: "Photo to video" },
  { href: "#object-video", label: "3D video" },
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
                <p className="font-display text-sm text-crimson-light italic">{String(i + 1).padStart(2, "0")}</p>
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
              <th scope="col" className="pb-4 font-normal text-ivory">Prompt to Pixel</th>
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

/** Prompt templates: pick a look, add your photo. */
function Templates() {
  return (
    <section id="templates" className="scroll-mt-20" aria-labelledby="templates-title">
      <SectionMark n="07" label="Templates" />
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <Headline id="templates-title" italic="on your own photo.">Love a look? Get it</Headline>
        <p className="max-w-sm text-[15px] leading-relaxed text-stone">
          Every template comes with its prompt already written. Pick one, add your photo, and get the same style:
          posters, selfie edits, film looks, anime and more.
        </p>
      </div>
      <TemplateGallery variant="preview" />
    </section>
  );
}

/** Advertises the Enhance studio with a working preview of its questions. */
function EnhanceTeaser() {
  const questions = [
    { q: "The background is busy. What should it become?", options: ["Seamless studio", "Blur it", "Leave as is"] },
    { q: "Should I warm up the light?", options: ["Golden hour", "Neutral studio", "Leave as is"] },
  ];
  const [picked, setPicked] = useState([0, 0]);
  return (
    <section id="enhance" className="scroll-mt-20" aria-labelledby="enhance-title">
      <SectionMark n="08" label="Enhance" />
      <div className="grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Headline id="enhance-title" italic="Make them better.">Already have photos?</Headline>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-stone">
            Upload any product or outfit photo. Prompt to Pixel looks at it, tells you what it sees, and asks what you
            want fixed, with a suggested answer for each question. Then it retouches the photo and upscales it with
            real detail, up to 4096 pixels on the long side.
          </p>
          <ul className="mt-8 border-b border-rule text-[15px]">
            {["Reads the photo and spots problems", "Asks, with suggestions you can tap", "Retouches only what you chose", "Upscales 2× or 4× for print"].map(
              (t, i) => (
                <li key={t} className="flex gap-4 border-t border-rule py-3.5">
                  <span className="font-display text-crimson-light italic">{String(i + 1).padStart(2, "0")}</span>
                  {t}
                </li>
              ),
            )}
          </ul>
          <Link
            href="/enhance"
            className="group mt-10 inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
          >
            Enhance a photo
            <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </div>

        <Reveal className="lg:col-span-6 lg:col-start-7">
          <div className="grid gap-6 border border-rule bg-ink-2 p-5 sm:grid-cols-[0.8fr_1fr] sm:p-6">
            <div>
              <Photo {...photos.after} className="aspect-[3/4]" />
              <p className="mt-2 text-[11px] text-stone tabular-nums">1086 × 1448 px → 3041 × 4054 px</p>
            </div>
            <div>
              <p className="text-[10px] tracking-[0.18em] text-stone uppercase">What we noticed</p>
              <p className="mt-2 font-display text-lg leading-snug">
                The outfit is clear, but the light is flat and the background pulls focus.
              </p>
              {questions.map((q, qi) => (
                <div key={q.q} className="mt-5 border-t border-rule pt-4">
                  <p className="text-sm">{q.q}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {q.options.map((o, oi) => (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={picked[qi] === oi}
                        onClick={() => setPicked((p) => p.map((v, i) => (i === qi ? oi : v)))}
                        className={clsx(
                          "border px-2.5 py-1 text-xs transition-colors",
                          picked[qi] === oi ? "border-ivory bg-ivory text-ink" : "border-rule text-ivory/80 hover:border-ivory/60",
                        )}
                      >
                        {o}
                        {oi === 0 && <span className={picked[qi] === oi ? "text-ink/60" : "text-crimson-light"}> · suggested</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-xs text-stone">A preview of the questions. The real ones are written for your photo.</p>
        </Reveal>
      </div>
    </section>
  );
}

/** Photo → video, explained in plain English, linking to the studio. */
function AnimateTeaser() {
  const ideas = ["Hair moves in the wind", "She turns and smiles", "Camera slowly comes closer"];
  const [picked, setPicked] = useState(0);
  return (
    <section id="photo-to-video" className="scroll-mt-20" aria-labelledby="animate-title">
      <SectionMark n="09" label="Photo to video" />
      <div className="grid gap-14 lg:grid-cols-12">
        <Reveal className="order-2 lg:order-1 lg:col-span-5">
          <div className="relative aspect-[4/5] overflow-hidden bg-ink-2">
            <Photo {...photos.hats} imgClassName="animate-drift" className="absolute! inset-0" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-4 pt-12">
              <div className="flex items-center gap-3 text-xs text-ivory">
                <span aria-hidden className="grid size-7 place-items-center rounded-full border border-ivory/70">▶</span>
                <span className="relative h-px flex-1 bg-ivory/30">
                  <span className="animate-timeline absolute inset-y-0 left-0 bg-ivory" />
                </span>
                <span className="tabular-nums">0:05</span>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-stone">Shown here with a slow zoom. Your real video moves the way you choose.</p>
        </Reveal>

        <div className="order-1 lg:order-2 lg:col-span-6 lg:col-start-7">
          <Headline id="animate-title" italic="move.">Make any picture</Headline>
          <p className="mt-6 max-w-md text-[16px] leading-relaxed text-stone">
            Have a photo you love? A product shot? An anime drawing? Add it, tell us how it should move, and get a
            short video you can post. No editing skills needed.
          </p>
          <ol className="mt-8 border-b border-rule text-[15px]">
            {[
              ["Add a picture", "A normal photo, an anime picture or a drawing."],
              ["Choose how it moves", "We suggest ideas for your picture, or you write your own."],
              ["Get your video", "5 or 10 seconds, ready in about two minutes."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4 border-t border-rule py-4">
                <span className="font-display text-crimson-light italic">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="block">{t}</span>
                  <span className="block text-sm text-stone">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-8">
            <p className="text-xs tracking-[0.15em] text-stone uppercase">Ideas we might suggest for this picture</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {ideas.map((t, i) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={picked === i}
                  onClick={() => setPicked(i)}
                  className={clsx(
                    "border px-3 py-1.5 text-[13px] transition-colors",
                    picked === i ? "border-ivory bg-ivory text-ink" : "border-rule text-ivory/80 hover:border-ivory/60",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <Link
            href="/animate"
            className="group mt-10 inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
          >
            Turn a photo into a video
            <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Idea → 3D object → turntable video, explained in plain English. */
function Object3dTeaser() {
  const flow = [
    ["Say your idea", "“A coffee mug shaped like a sleeping cat.”"],
    ["Answer two quick questions", "Style, colour. We suggest the best answer."],
    ["Check the picture", "Not right? Draw it again before anything is built."],
    ["Get a 3D model and a video", "Spin it, then record it turning: square, tall or wide."],
  ];
  return (
    <section id="object-video" className="scroll-mt-20" aria-labelledby="object3d-title">
      <SectionMark n="10" label="3D object video" />
      <div className="grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Headline id="object3d-title" italic="See it turn in 3D.">Say your idea.</Headline>
          <p className="mt-6 max-w-md text-[16px] leading-relaxed text-stone">
            Type any object you can imagine. We help you shape the idea, build a real 3D model of it, and make a
            video of it turning round, ready for your shop or socials. No 3D skills needed.
          </p>
          <ol className="mt-8 border-b border-rule text-[15px]">
            {flow.map(([t, d], i) => (
              <li key={t} className="flex gap-4 border-t border-rule py-4">
                <span className="font-display text-crimson-light italic">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="block">{t}</span>
                  <span className="block text-sm text-stone">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link
            href="/3d"
            className="group mt-10 inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover"
          >
            Make a 3D object video
            <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </div>

        <Reveal className="lg:col-span-6 lg:col-start-7">
          <div className="relative overflow-hidden border border-rule bg-ink-2">
            <LoopClip src="/landing/3d-object.mp4" start={26.5} end={34.5} label="A character drawn, animated and built in 3D" />
            <p className="pointer-events-none absolute top-3 left-3 bg-ink/70 px-2 py-1 text-[10px] tracking-[0.2em] text-ivory/80 uppercase backdrop-blur">
              Idea → 3D
            </p>
          </div>
          <p className="mt-3 text-xs text-stone">Example: one character, drawn, brought to life, then built as a 3D model.</p>
        </Reveal>
      </div>
    </section>
  );
}

/**
 * Plays one stretch of a video on a silent loop. Loads only when scrolled
 * near, and pauses while off screen.
 */
function LoopClip({ src, start, end, label }: { src: string; start: number; end: number; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          void v.play().catch(() => {});
        } else {
          v.pause();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      src={near ? `${src}#t=${start}` : undefined}
      muted
      playsInline
      autoPlay
      preload="none"
      aria-label={label}
      onLoadedMetadata={(e) => (e.currentTarget.currentTime = start)}
      onTimeUpdate={(e) => {
        const v = e.currentTarget;
        if (v.currentTime >= end || v.currentTime < start - 0.5) v.currentTime = start;
      }}
      onEnded={(e) => {
        e.currentTarget.currentTime = start;
        void e.currentTarget.play();
      }}
      className="block aspect-video w-full object-cover"
    />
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
      <SectionMark n="12" label="Questions" />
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
      <p className="font-display text-[11vw] leading-none tracking-[-0.03em] whitespace-nowrap text-ivory/90 lg:text-[7.5rem]">
        Prompt to <em className="italic">Pixel</em>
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
