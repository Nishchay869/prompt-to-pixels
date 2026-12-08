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
            className="shrink-0 border border-rule px-3 py-1.5 text-[13px] text-stone transition-colors hover:border-ivory/60 hover:text-ivory"
          >
            {i.title}
          </button>
        ))}
      </div>
      <button
        onClick={() => row.current?.scrollBy({ left: 240, behavior: "smooth" })}
        className="absolute top-0 right-0 hidden h-8 w-12 items-center justify-end bg-gradient-to-l from-ink via-ink/80 to-transparent text-stone hover:text-ivory sm:flex"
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
    <section className="mt-20 border-t border-rule pt-6" aria-labelledby="ideas-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ideas-heading" className="font-display text-2xl italic">
            Or start from one of these
          </h2>
          <p className="mt-1 text-sm text-stone">{cat.blurb}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => tabs.current?.scrollBy({ left: -200, behavior: "smooth" })}
            className="p-1 text-stone hover:text-ivory sm:hidden"
            aria-label="Previous categories"
          >
            <ChevronLeft className="size-4" />
          </button>
          <div
            ref={tabs}
            role="tablist"
            aria-label="Idea categories"
            className="no-scrollbar flex max-w-[78vw] gap-5 overflow-x-auto"
          >
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={c.id === active}
                onClick={() => setActive(c.id)}
                className={clsx(
                  "shrink-0 border-b py-1 text-[13px] transition-colors",
                  c.id === active ? "border-ivory text-ivory" : "border-transparent text-stone hover:text-ivory",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div role="tabpanel" className="mt-6 grid grid-cols-1 border-t border-l border-rule sm:grid-cols-2 xl:grid-cols-5">
        {cat.ideas.map((idea) => (
          <IdeaCard key={idea.title} idea={idea} onPick={onPick} />
        ))}
      </div>
    </section>
  );
}

function IdeaCard({ idea, onPick }: { idea: Idea; onPick: (i: Idea) => void }) {
  const isVideo = idea.options?.intent === "video";
  const tags = [isVideo ? "Video" : "Image", idea.needsMedia ? "Your photo" : null].filter(Boolean);
  return (
    <button
      onClick={() => onPick(idea)}
      className="group flex min-h-44 flex-col border-r border-b border-rule p-4 text-left transition-colors hover:bg-ink-2"
    >
      <span className="text-[10px] tracking-[0.18em] text-stone uppercase">{tags.join(" · ")}</span>
      <span className="mt-3 font-display text-xl leading-tight text-ivory italic">{idea.title}</span>
      <span className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-stone">{idea.prompt}</span>
      <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-stone transition-colors group-hover:text-ivory">
        Use this prompt <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}
