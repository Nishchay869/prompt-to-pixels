import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Two-panel auth layout: an illustrated hero (top on mobile, left on
 * desktop) and the form. Artwork is drawn in SVG/CSS, no stock imagery.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[1.05fr_1fr]">
      <HeroPanel />
      <main className="flex min-h-[60dvh] items-start justify-center px-5 pt-8 pb-12 sm:px-8 lg:min-h-dvh lg:items-center lg:py-12">
        <div className="w-full max-w-[420px]">{children}</div>
      </main>
    </div>
  );
}

function HeroPanel() {
  return (
    <section
      aria-label="GoStudio"
      className="relative m-3 flex h-[42dvh] min-h-[300px] flex-col overflow-hidden rounded-[28px] lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)]"
      style={{
        background:
          "radial-gradient(80% 60% at 20% 10%, rgb(155 123 255 / .55), transparent 60%), radial-gradient(70% 60% at 90% 80%, rgb(45 212 230 / .40), transparent 60%), linear-gradient(160deg, #1b1533, #0b1622)",
      }}
    >
      <div aria-hidden className="canvas-grid absolute inset-0 opacity-70" />

      {/* Logo */}
      <Link href="/" className="relative z-10 flex items-center gap-2 p-6 font-semibold tracking-tight text-white">
        <span className="bg-aurora grid size-8 place-items-center rounded-[10px] shadow-lg shadow-black/30">
          <svg viewBox="0 0 24 24" className="size-4.5 text-[#0a0a10]" fill="none" aria-hidden>
            <path d="M18 8.5A7 7 0 1 0 19 13h-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="12" cy="12" r="1.8" fill="currentColor" />
          </svg>
        </span>
        GoStudio
      </Link>

      {/* Illustration: a fan of "generated" frames orbiting a prompt bubble */}
      <div aria-hidden className="relative flex flex-1 items-center justify-center">
        <svg viewBox="0 0 400 300" className="absolute inset-x-0 top-1/2 h-auto w-full -translate-y-1/2 opacity-60">
          <path d="M-20 210 C 120 150, 280 150, 420 210" stroke="white" strokeOpacity=".35" strokeWidth="1.5" fill="none" />
        </svg>
        <Sparkle className="top-[14%] left-[16%] size-5" />
        <Sparkle className="top-[22%] right-[20%] size-7" />
        <Sparkle className="bottom-[20%] left-[26%] size-3.5" />
        <Sparkle className="right-[12%] bottom-[30%] size-4" />

        <div className="relative h-[190px] w-[260px] sm:h-[230px] sm:w-[320px]">
          <Frame className="top-6 left-0 -rotate-12" hue1={28} hue2={330} label="IMG" />
          <Frame className="top-0 left-1/2 z-10 -translate-x-1/2" hue1={262} hue2={190} label="VIDEO" play />
          <Frame className="top-6 right-0 rotate-12" hue1={160} hue2={210} label="3D" />
          <div className="absolute -bottom-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3.5 py-2 text-[11px] whitespace-nowrap text-white shadow-xl backdrop-blur sm:text-xs">
            <span className="bg-aurora size-2 rounded-full" />
            “a cosy candle ad, autumn mood”
          </div>
        </div>
      </div>

      <div className="relative z-10 hidden p-8 lg:block">
        <h2 className="max-w-md text-3xl leading-tight font-semibold tracking-tight text-white">
          Turn one sentence into visuals that ship.
        </h2>
        <p className="mt-2 max-w-sm text-sm text-white/70">
          Images, video, audio and 3D, made by an agent that asks when it needs to.
        </p>
      </div>
    </section>
  );
}

function Frame({
  className,
  hue1,
  hue2,
  label,
  play,
}: {
  className: string;
  hue1: number;
  hue2: number;
  label: string;
  play?: boolean;
}) {
  return (
    <div
      className={`absolute h-[150px] w-[118px] overflow-hidden rounded-2xl border border-white/20 shadow-2xl shadow-black/40 sm:h-[180px] sm:w-[140px] ${className}`}
      style={{
        background: `radial-gradient(70% 60% at 30% 20%, hsl(${hue1} 85% 65%), transparent 65%), radial-gradient(80% 70% at 80% 90%, hsl(${hue2} 80% 55%), transparent 65%), hsl(${hue1} 35% 18%)`,
      }}
    >
      <span className="absolute top-2 left-2 rounded-full bg-black/40 px-2 py-0.5 text-[9px] font-semibold tracking-wider text-white">
        {label}
      </span>
      {play && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-10 place-items-center rounded-full bg-white/90 shadow-lg">
            <svg viewBox="0 0 24 24" className="ml-0.5 size-4 text-[#1b1533]" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </span>
      )}
      <span className="absolute -right-6 -bottom-8 size-24 rounded-full border border-white/25" />
    </div>
  );
}

function Sparkle({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`absolute text-white/85 ${className}`} fill="currentColor">
      <path d="M12 0c.6 6.6 5.4 11.4 12 12-6.6.6-11.4 5.4-12 12-.6-6.6-5.4-11.4-12-12C6.6 11.4 11.4 6.6 12 0z" />
    </svg>
  );
}
