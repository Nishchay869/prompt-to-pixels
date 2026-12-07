"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Film,
  Gem,
  ImagePlus,
  Megaphone,
  Palette,
  Shirt,
  ShoppingBag,
  Sparkles,
  Sun,
  User,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import type { ComposeOptions } from "@/lib/presets";

export interface Idea {
  title: string;
  prompt: string;
  icon: LucideIcon;
  /** Two hues for the generated poster art. */
  hues: [number, number];
  options?: Partial<ComposeOptions>;
  needsMedia?: boolean;
}

interface Category {
  id: string;
  label: string;
  blurb: string;
  ideas: Idea[];
}

/* Poster art is drawn in CSS from the hues: no stock imagery to license. */
const CATEGORIES: Category[] = [
  {
    id: "product",
    label: "Product shots",
    blurb: "Studio-grade visuals for anything you sell.",
    ideas: [
      { title: "Hero on a plinth", icon: ShoppingBag, hues: [28, 340], options: { intent: "image", styleId: "studio" }, prompt: "A matte black wireless headphone resting on a travertine plinth, soft rim light, warm beige backdrop, 4:5" },
      { title: "Floating cosmetics", icon: Gem, hues: [320, 260], options: { intent: "image", styleId: "3d" }, prompt: "Three skincare bottles floating among water droplets, pastel gradient background, glossy reflections, square" },
      { title: "Lifestyle flat-lay", icon: Camera, hues: [40, 160], options: { intent: "image", styleId: "editorial" }, prompt: "Overhead flat-lay of a ceramic coffee cup, croissant and linen napkin on oak, morning window light, 4:5" },
      { title: "Your product, new scene", icon: ImagePlus, hues: [190, 250], needsMedia: true, options: { intent: "image" }, prompt: "Place my product on a sunlit marble countertop with soft shadows and a few eucalyptus leaves" },
      { title: "360° turntable", icon: Clapperboard, hues: [260, 200], options: { intent: "video", styleId: "studio" }, prompt: "A slow 360-degree turntable video of a minimalist white sneaker on a seamless grey studio background" },
    ],
  },
  {
    id: "ads",
    label: "Social ads",
    blurb: "Scroll-stopping creative in the right format.",
    ideas: [
      { title: "Summer drink launch", icon: Megaphone, hues: [50, 15], options: { intent: "image" }, prompt: "Three 9:16 story ad visuals for a citrus sparkling water called Zest: bright, summery, bold typography space" },
      { title: "6-second bumper", icon: Film, hues: [0, 280], options: { intent: "video", styleId: "cinematic" }, prompt: "A punchy 6-second vertical video ad for running shoes: city dawn, fast cuts of feet hitting wet pavement" },
      { title: "Before / after", icon: Wand2, hues: [170, 210], needsMedia: true, options: { intent: "image" }, prompt: "Make a clean before/after comparison ad from my photo, with an empty band at the top for a headline" },
      { title: "Fashion drop", icon: Shirt, hues: [330, 30], options: { intent: "image", styleId: "editorial" }, prompt: "Editorial campaign shot of a model in an oversized camel coat on a windy rooftop, golden hour, 4:5" },
      { title: "UGC-style testimonial", icon: User, hues: [210, 140], options: { intent: "video" }, prompt: "A handheld, selfie-style 10 second video of a young woman excitedly showing a new water bottle in her kitchen" },
    ],
  },
  {
    id: "story",
    label: "Story & motion",
    blurb: "Short cinematic moments and animated scenes.",
    ideas: [
      { title: "Misty forest flyover", icon: Sun, hues: [140, 40], options: { intent: "video", styleId: "cinematic" }, prompt: "A 5-second cinematic drone shot over a misty pine forest at sunrise, golden light breaking through the fog" },
      { title: "Animate my image", icon: Clapperboard, hues: [250, 190], needsMedia: true, options: { intent: "video" }, prompt: "Animate this image with a slow cinematic camera push-in and subtle natural motion" },
      { title: "Anime opening shot", icon: Sparkles, hues: [280, 330], options: { intent: "video", styleId: "anime" }, prompt: "An anime-style opening shot: a girl on a bike crossing a seaside town at sunset, petals drifting" },
      { title: "Storybook moment", icon: Palette, hues: [190, 120], options: { intent: "image", styleId: "watercolor" }, prompt: "A watercolor storybook illustration of a fox reading under a mushroom during light rain" },
      { title: "Retro film still", icon: Film, hues: [30, 200], options: { intent: "image", styleId: "film" }, prompt: "A 35mm film still of a diner at night in the rain, neon reflections, lone customer at the counter" },
    ],
  },
  {
    id: "edit",
    label: "Edit a photo",
    blurb: "Bring your own image; describe the change.",
    ideas: [
      { title: "Swap the background", icon: ImagePlus, hues: [200, 30], needsMedia: true, prompt: "Keep the subject exactly and put them in a sunlit Mediterranean street" },
      { title: "Restyle as watercolor", icon: Palette, hues: [180, 300], needsMedia: true, options: { styleId: "watercolor" }, prompt: "Turn my photo into a soft watercolor illustration, keep the composition" },
      { title: "Studio portrait", icon: User, hues: [20, 260], needsMedia: true, options: { styleId: "studio" }, prompt: "Turn my selfie into a professional studio headshot with soft key light and a neutral grey backdrop" },
      { title: "Season change", icon: Sun, hues: [90, 210], needsMedia: true, prompt: "Make this scene look like a snowy winter evening with warm windows glowing" },
      { title: "Clean up & upscale", icon: Wand2, hues: [240, 170], needsMedia: true, prompt: "Remove distracting objects from the background and upscale the image while keeping it natural" },
    ],
  },
];

export const QUICK_STARTS: Idea[] = [
  CATEGORIES[0].ideas[0],
  CATEGORIES[2].ideas[0],
  CATEGORIES[1].ideas[0],
  CATEGORIES[3].ideas[0],
  CATEGORIES[2].ideas[1],
  CATEGORIES[1].ideas[1],
];

/** Horizontal row of quick-start chips under the hero composer. */
export function QuickStarts({ onPick }: { onPick: (i: Idea) => void }) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div className="relative mt-4">
      <div ref={row} className="no-scrollbar flex gap-2 overflow-x-auto px-1 pb-1">
        {QUICK_STARTS.map((i) => (
          <button
            key={i.title}
            onClick={() => onPick(i)}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-panel/60 px-3.5 py-1.5 text-[13px] text-muted transition-colors hover:border-accent/60 hover:text-fg"
          >
            <i.icon className="size-3.5" />
            {i.title}
          </button>
        ))}
      </div>
      <button
        onClick={() => row.current?.scrollBy({ left: 240, behavior: "smooth" })}
        className="absolute top-0 right-0 hidden h-8 w-12 items-center justify-end bg-gradient-to-l from-bg via-bg/80 to-transparent text-muted hover:text-fg sm:flex"
        aria-label="More ideas"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}

/** Category tabs + poster cards. Picking one fills the composer. */
export function IdeaGallery({ onPick }: { onPick: (i: Idea) => void }) {
  const [active, setActive] = useState(CATEGORIES[0].id);
  const cat = CATEGORIES.find((c) => c.id === active)!;
  const tabs = useRef<HTMLDivElement>(null);

  return (
    <section className="mt-16" aria-labelledby="ideas-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ideas-heading" className="text-lg font-semibold tracking-tight">
            Start from an idea
          </h2>
          <p className="mt-0.5 text-sm text-muted">{cat.blurb}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => tabs.current?.scrollBy({ left: -200, behavior: "smooth" })}
            className="rounded-full p-1 text-muted hover:text-fg sm:hidden"
            aria-label="Previous categories"
          >
            <ChevronLeft className="size-4" />
          </button>
          <div
            ref={tabs}
            role="tablist"
            aria-label="Idea categories"
            className="no-scrollbar flex max-w-[78vw] gap-1 overflow-x-auto rounded-full border border-border bg-panel/60 p-1"
          >
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={c.id === active}
                onClick={() => setActive(c.id)}
                className={clsx(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-[13px] transition-colors",
                  c.id === active ? "bg-fg text-bg" : "text-muted hover:text-fg",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div role="tabpanel" className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {cat.ideas.map((idea) => (
          <IdeaCard key={idea.title} idea={idea} onPick={onPick} />
        ))}
      </div>
    </section>
  );
}

function IdeaCard({ idea, onPick }: { idea: Idea; onPick: (i: Idea) => void }) {
  const [a, b] = idea.hues;
  const isVideo = idea.options?.intent === "video";
  return (
    <button
      onClick={() => onPick(idea)}
      className="group overflow-hidden rounded-2xl border border-border bg-panel text-left transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-xl hover:shadow-accent/10"
    >
      <div
        className="relative aspect-[4/3] overflow-hidden"
        style={{
          background: `
            radial-gradient(60% 80% at 20% 15%, hsl(${a} 85% 62% / .9), transparent 60%),
            radial-gradient(70% 90% at 85% 90%, hsl(${b} 80% 52% / .85), transparent 65%),
            linear-gradient(160deg, hsl(${a} 40% 14%), hsl(${b} 45% 10%))`,
        }}
      >
        {/* Layered "lens" shapes give each poster depth without imagery. */}
        <div
          aria-hidden
          className="absolute -right-6 -bottom-10 size-36 rounded-full border border-white/20 transition-transform duration-500 group-hover:scale-110"
        />
        <div
          aria-hidden
          className="absolute -right-2 -bottom-4 size-20 rounded-full bg-white/10 backdrop-blur-sm transition-transform duration-500 group-hover:-translate-y-1"
        />
        <idea.icon
          aria-hidden
          className="absolute top-4 left-4 size-7 text-white/90 drop-shadow"
          strokeWidth={1.5}
        />
        <div className="absolute top-3 right-3 flex gap-1">
          {isVideo && (
            <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium tracking-wide text-white uppercase backdrop-blur">
              Video
            </span>
          )}
          {idea.needsMedia && (
            <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium tracking-wide text-white uppercase backdrop-blur">
              Your media
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-3.5 py-3">
        <span className="truncate text-sm font-medium">{idea.title}</span>
        <ArrowRight className="size-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
      </div>
    </button>
  );
}
