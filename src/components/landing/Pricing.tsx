"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { CtaButton, Headline, SectionMark } from "./primitives";
import { PLACEHOLDERS, pricing } from "./content";

type Billing = "monthly" | "yearly";

/**
 * Pricing, adapted from 21st.dev "Pricing Section with Monthly/Yearly Toggle"
 * (Ink Orbit, kedhareswer): billing switch, prices that count to the new
 * value, and print crop marks around the featured plan. Restyled as an
 * editorial three-column table.
 */
export function Pricing({ onStart }: { onStart: () => void }) {
  const [billing, setBilling] = useState<Billing>("monthly");
  const off = pricing.yearlyDiscount;
  return (
    <section id="pricing" className="scroll-mt-20">
      <SectionMark n="11" label="Pricing" placeholder={PLACEHOLDERS.pricing} />
      <div className="flex flex-wrap items-end justify-between gap-8">
        <Headline italic="pay for the images.">No day rates,</Headline>
        <div role="group" aria-label="Billing period" className="flex items-center gap-1 text-[13px]">
          {(["monthly", "yearly"] as const).map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={billing === b}
              onClick={() => setBilling(b)}
              className={clsx(
                "border-b px-1 py-1 capitalize transition-colors",
                billing === b ? "border-ivory text-ivory" : "border-transparent text-stone hover:text-ivory",
              )}
            >
              {b}
              {b === "yearly" && off > 0 && <span className="ml-1 text-crimson-light">−{Math.round(off * 100)}%</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-14 grid border-t border-rule lg:grid-cols-3">
        {pricing.plans.map((plan, i) => {
          const price = billing === "monthly" ? plan.price : Math.round(plan.price * (1 - off));
          const saving = billing === "yearly" ? (plan.price - price) * 12 : 0;
          const hot = Boolean(plan.featured);
          return (
            <article
              key={plan.name}
              className={clsx(
                "relative flex flex-col gap-6 border-rule px-0 py-10 lg:px-8",
                i > 0 && "border-t lg:border-t-0 lg:border-l",
                hot && "lg:bg-ink-2",
              )}
            >
              {hot &&
                (["top-2 left-2 border-t border-l", "top-2 right-2 border-t border-r", "bottom-2 left-2 border-b border-l", "bottom-2 right-2 border-b border-r"] as const).map(
                  (pos) => <span key={pos} aria-hidden className={clsx("absolute hidden size-3 border-ivory/50 lg:block", pos)} />,
                )}
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-2xl italic">{plan.name}</h3>
                {hot && <span className="text-[10px] tracking-[0.2em] text-crimson-light uppercase">Most chosen</span>}
              </div>
              <p className="-mt-3 text-sm text-stone">{plan.description}</p>
              <div>
                <p className="font-display text-6xl tabular-nums">
                  $<Ticker value={price} />
                  <span className="ml-2 font-sans text-sm text-stone">/ month</span>
                </p>
                <p className="mt-2 text-xs text-stone">
                  {saving > 0 ? `Billed yearly. You save $${saving}.` : "Billed monthly."} {plan.credits}.
                </p>
              </div>
              <ul className="space-y-2.5 border-t border-rule pt-6 text-[15px] text-ivory/85">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <span aria-hidden className="text-stone">—</span>
                    {f}
                  </li>
                ))}
              </ul>
              <CtaButton onClick={onStart} variant={hot ? "solid" : "outline"} className="mt-auto justify-between">
                Start with {plan.name}
              </CtaButton>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** Counts from the previous price to the new one (Ink Orbit's PriceTicker). */
function Ticker({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const duration = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 500;
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = duration ? Math.min(1, (now - t0) / duration) : 1;
      const v = start + (value - start) * (1 - Math.pow(1 - t, 3));
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{Math.round(shown)}</>;
}
