"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Download, ImagePlus, Loader2, X } from "lucide-react";
import { StudioShell } from "@/components/studio/shared";
import { uploadFile } from "@/lib/upload";

/**
 * Collage: lay 2-6 photos out in a clean grid and export it. Drawn in the
 * browser on a canvas, so photos are never altered by a model and it costs
 * nothing; the finished collage is uploaded and saved to My creations.
 */
const MAX = 6;
const LONG_SIDE = 2400;

const RATIOS: Array<[number, number]> = [[1, 1], [4, 5], [3, 4], [9, 16], [3, 2], [16, 9]];
const BACKGROUNDS = [
  { id: "ivory", color: "#efe9df", label: "Ivory" },
  { id: "white", color: "#ffffff", label: "White" },
  { id: "ink", color: "#171717", label: "Ink" },
  { id: "forest", color: "#06110c", label: "Forest" },
  { id: "black", color: "#000000", label: "Black" },
];

/** A layout: photos split into rows (or columns), each group with a weight. */
interface Layout {
  id: string;
  label: string;
  dir: "rows" | "cols";
  groups: number[];
  weights: number[];
}

function layoutsFor(n: number): Layout[] {
  if (n < 2) return [];
  const even = (dir: "rows" | "cols", label: string): Layout => {
    const per = n <= 3 ? n : Math.ceil(n / 2);
    const groups = n <= 3 ? [n] : [per, n - per];
    return { id: `${dir}-grid`, label, dir, groups, weights: groups.map(() => 1) };
  };
  const out: Layout[] = [even("rows", "Grid")];
  if (n <= 4) out.push({ id: "stack", label: "Stack", dir: "rows", groups: Array(n).fill(1), weights: Array(n).fill(1) });
  if (n >= 3) {
    out.push({ id: "feature-left", label: "Feature left", dir: "cols", groups: [1, n - 1], weights: [1.6, 1] });
    out.push({ id: "feature-top", label: "Feature top", dir: "rows", groups: [1, n - 1], weights: [1.5, 1] });
  }
  if (n >= 4) out.push(even("cols", "Columns"));
  return out;
}

/** Cells in a unit box, in photo order. */
function cells(layout: Layout, gap: number, W: number, H: number) {
  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  const total = layout.weights.reduce((a, b) => a + b, 0);
  const along = layout.dir === "rows" ? H : W;
  const across = layout.dir === "rows" ? W : H;
  const usable = along - gap * (layout.groups.length + 1);
  let pos = gap;
  layout.groups.forEach((count, gi) => {
    const size = (usable * layout.weights[gi]) / total;
    const each = (across - gap * (count + 1)) / count;
    for (let i = 0; i < count; i++) {
      const a = gap + i * (each + gap);
      rects.push(layout.dir === "rows" ? { x: a, y: pos, w: each, h: size } : { x: pos, y: a, w: size, h: each });
    }
    pos += size + gap;
  });
  return rects;
}

interface Photo {
  id: string;
  src: string;
  img: HTMLImageElement;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    // Remote photos (fal, Supabase) allow CORS; needed to export the canvas.
    if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't load a photo."));
    img.src = src;
  });
}

function draw(
  ctx: CanvasRenderingContext2D,
  photos: Photo[],
  layout: Layout,
  o: { W: number; H: number; gap: number; bg: string; radius: number },
) {
  ctx.fillStyle = o.bg;
  ctx.fillRect(0, 0, o.W, o.H);
  cells(layout, o.gap, o.W, o.H).forEach((c, i) => {
    const p = photos[i];
    if (!p) return;
    // Cover-fit: fill the cell, crop the overflow evenly.
    const s = Math.max(c.w / p.img.naturalWidth, c.h / p.img.naturalHeight);
    const sw = c.w / s;
    const sh = c.h / s;
    const sx = (p.img.naturalWidth - sw) / 2;
    const sy = (p.img.naturalHeight - sh) / 2;
    ctx.save();
    ctx.beginPath();
    if (o.radius > 0) ctx.roundRect(c.x, c.y, c.w, c.h, o.radius);
    else ctx.rect(c.x, c.y, c.w, c.h);
    ctx.clip();
    ctx.drawImage(p.img, sx, sy, sw, sh, c.x, c.y, c.w, c.h);
    ctx.restore();
  });
}

export function CollageStudio() {
  const params = useSearchParams();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [layoutId, setLayoutId] = useState("rows-grid");
  const [ratio, setRatio] = useState<[number, number]>([4, 5]);
  const [gap, setGap] = useState(2); // % of the short side
  const [bg, setBg] = useState(BACKGROUNDS[0].color);
  const [rounded, setRounded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ url: string; blob: Blob } | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Photos passed from My creations (?src=…&src=…).
  const srcKey = params.getAll("src").join("|");
  useEffect(() => {
    const list = srcKey.split("|").filter((s) => /^https:\/\//.test(s)).slice(0, MAX);
    if (!list.length) return;
    let cancelled = false;
    Promise.allSettled(list.map(loadImage)).then((res) => {
      if (cancelled) return;
      const ok = res.flatMap((r, i) => (r.status === "fulfilled" ? [{ id: `${i}-${list[i]}`, src: list[i], img: r.value }] : []));
      setPhotos(ok);
      if (ok.length < list.length) setError("Some photos couldn't be loaded.");
    });
    return () => {
      cancelled = true;
    };
  }, [srcKey]);

  const layouts = layoutsFor(photos.length);
  const layout = layouts.find((l) => l.id === layoutId) ?? layouts[0];

  const size = (long: number) => {
    const r = ratio[0] / ratio[1];
    return r >= 1 ? { W: long, H: Math.round(long / r) } : { W: Math.round(long * r), H: long };
  };

  // Live preview at screen size.
  useEffect(() => {
    const canvas = preview.current;
    if (!canvas || !layout) return;
    const { W, H } = size(900);
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    draw(ctx, photos, layout, { W, H, gap: (Math.min(W, H) * gap) / 100, bg, radius: rounded ? Math.min(W, H) * 0.02 : 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos, layout, ratio, gap, bg, rounded]);

  const addFiles = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/")).slice(0, MAX - photos.length);
    if (!images.length) return;
    setError(null);
    setSaved(null);
    try {
      const loaded = await Promise.all(
        images.map(async (f) => {
          const src = URL.createObjectURL(f);
          return { id: `${Date.now()}-${f.name}-${Math.random()}`, src, img: await loadImage(src) };
        }),
      );
      setPhotos((p) => [...p, ...loaded].slice(0, MAX));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read a photo.");
    }
  };

  const move = (i: number, d: -1 | 1) =>
    setPhotos((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const next = [...p];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const make = async () => {
    if (!layout || photos.length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const { W, H } = size(LONG_SIDE);
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      draw(ctx, photos, layout, { W, H, gap: (Math.min(W, H) * gap) / 100, bg, radius: rounded ? Math.min(W, H) * 0.02 : 0 });
      const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't export."))), "image/png"));
      const { url } = await uploadFile(new File([blob], "collage.png", { type: "image/png" }));
      const r = await fetch("/api/creations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, prompt: `Collage of ${photos.length} photos` }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Couldn't save the collage.");
      setSaved({ url: d.url ?? url, blob });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't make the collage.");
    } finally {
      setBusy(false);
    }
  };

  const saveLocal = () => {
    if (!saved) return;
    const href = URL.createObjectURL(saved.blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = "collage.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 5000);
  };

  return (
    <StudioShell
      name="Collage"
      eyebrow="Photo collage"
      heading={
        <>
          Several photos, <em className="text-ivory/85 italic">one clean layout.</em>
        </>
      }
      intro="Add two to six photos, pick a layout and a shape. Your photos are placed as they are, cropped to fit, never redrawn."
      onReset={photos.length ? () => (setPhotos([]), setSaved(null)) : undefined}
      error={error}
    >
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          void addFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {photos.length === 0 ? (
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void addFiles([...e.dataTransfer.files]);
          }}
          className="flex min-h-[340px] w-full flex-col items-center justify-center gap-4 border border-dashed border-ivory/25 text-center transition-colors hover:border-ivory/50"
        >
          <ImagePlus className="size-8 text-stone" strokeWidth={1.2} />
          <span className="font-display text-2xl italic">Drop two to six photos</span>
          <span className="text-sm text-stone">Or pick photos from My creations and choose “Make a collage”.</span>
        </button>
      ) : (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {photos.length < 2 ? (
              <div className="grid aspect-[4/5] place-items-center border border-dashed border-rule text-sm text-stone">Add one more photo.</div>
            ) : (
              <canvas ref={preview} className="mx-auto block h-auto max-h-[72vh] w-auto max-w-full border border-rule" />
            )}
          </div>

          <div className="space-y-8 lg:col-span-5">
            <Section n="01" title="Photos" hint={`${photos.length} of ${MAX}`}>
              <div className="flex flex-wrap gap-2">
                {photos.map((p, i) => (
                  <figure key={p.id} className="group relative size-20 border border-rule">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.src} crossOrigin={/^https?:/.test(p.src) ? "anonymous" : undefined} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                    <span className="absolute top-1 left-1 bg-ink/80 px-1 text-[10px] text-ivory tabular-nums">{i + 1}</span>
                    <figcaption className="absolute inset-x-0 bottom-0 flex justify-between bg-ink/80 opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                      <button type="button" onClick={() => move(i, -1)} aria-label="Move earlier" className="p-1 text-ivory disabled:opacity-30" disabled={i === 0}>
                        <ArrowLeft className="size-3" />
                      </button>
                      <button type="button" onClick={() => setPhotos((x) => x.filter((y) => y.id !== p.id))} aria-label="Remove" className="p-1 text-ivory hover:text-crimson-light">
                        <X className="size-3" />
                      </button>
                      <button type="button" onClick={() => move(i, 1)} aria-label="Move later" className="p-1 text-ivory disabled:opacity-30" disabled={i === photos.length - 1}>
                        <ArrowRight className="size-3" />
                      </button>
                    </figcaption>
                  </figure>
                ))}
                {photos.length < MAX && (
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className="grid size-20 place-items-center border border-dashed border-rule text-stone hover:border-ivory/40 hover:text-ivory"
                    aria-label="Add photos"
                  >
                    <ImagePlus className="size-5" />
                  </button>
                )}
              </div>
            </Section>

            {layouts.length > 0 && (
              <Section n="02" title="Layout">
                <div className="flex flex-wrap gap-1.5">
                  {layouts.map((l) => (
                    <Choice key={l.id} on={layout?.id === l.id} onClick={() => setLayoutId(l.id)}>
                      <LayoutGlyph layout={l} />
                      {l.label}
                    </Choice>
                  ))}
                </div>
              </Section>
            )}

            <Section n="03" title="Shape">
              <div className="flex flex-wrap gap-1.5">
                {RATIOS.map(([w, h]) => (
                  <Choice key={`${w}:${h}`} on={ratio[0] === w && ratio[1] === h} onClick={() => setRatio([w, h])}>
                    {w}:{h}
                  </Choice>
                ))}
              </div>
            </Section>

            <Section n="04" title="Finish">
              <div className="space-y-4">
                <label className="block text-xs text-stone">
                  Spacing
                  <input type="range" min={0} max={6} step={0.5} value={gap} onChange={(e) => setGap(Number(e.target.value))} className="mt-1 block w-full accent-[#d4af37]" />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {BACKGROUNDS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      title={b.label}
                      aria-label={`${b.label} background`}
                      aria-pressed={bg === b.color}
                      onClick={() => setBg(b.color)}
                      className={clsx("size-7 border", bg === b.color ? "border-gold ring-1 ring-gold" : "border-rule")}
                      style={{ background: b.color }}
                    />
                  ))}
                  <Choice on={rounded} onClick={() => setRounded((r) => !r)}>
                    Rounded corners
                  </Choice>
                </div>
              </div>
            </Section>

            <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-6">
              <button
                type="button"
                onClick={make}
                disabled={busy || photos.length < 2}
                className="group inline-flex items-center gap-3 bg-crimson px-6 py-3.5 text-[13px] tracking-[0.08em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-50"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {busy ? "Saving…" : saved ? "Save again" : "Make collage"}
                {!busy && <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />}
              </button>
              {saved && (
                <button
                  type="button"
                  onClick={saveLocal}
                  className="flex items-center gap-2 border border-rule px-4 py-3 text-[13px] text-ivory hover:border-ivory/40"
                >
                  <Download className="size-4" /> Download
                </button>
              )}
            </div>
            {saved && <p className="text-xs text-stone">Saved to My creations at full size ({size(LONG_SIDE).W} × {size(LONG_SIDE).H} px).</p>}
          </div>
        </div>
      )}
    </StudioShell>
  );
}

function LayoutGlyph({ layout }: { layout: Layout }) {
  const r = cells(layout, 1.5, 18, 18);
  return (
    <svg viewBox="0 0 18 18" className="size-4" aria-hidden>
      {r.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} fill="currentColor" opacity={0.7} />
      ))}
    </svg>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={clsx(
        "flex items-center gap-2 border px-2.5 py-1.5 text-[13px] transition-colors",
        on ? "border-ivory/60 bg-ivory/[0.06] text-ivory" : "border-rule text-stone hover:text-ivory",
      )}
    >
      {children}
    </button>
  );
}

function Section({ n, title, hint, children }: { n: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="mb-3 flex items-baseline gap-3 text-[15px]">
        <span className="font-display text-gold italic">{n}</span>
        {title}
        {hint && <span className="text-xs text-stone tabular-nums">{hint}</span>}
      </p>
      {children}
    </section>
  );
}
