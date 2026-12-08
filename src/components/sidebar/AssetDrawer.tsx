"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Check, Download, ExternalLink, ImageOff, Images, LayoutDashboard, Music, Trash2, Wand2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { ModelViewer } from "@/components/media/ModelViewer";
import { useStudio } from "@/components/StudioProvider";
import { useRevision } from "@/lib/chat-store";
import type { Creation } from "@/lib/types";
import { onDownload } from "@/lib/download";

type Filter = "all" | "image" | "video" | "audio" | "3d";

/** "My creations": every generated asset, one click to reuse in a prompt. */
export function AssetDrawer() {
  const { drawerOpen, setDrawerOpen, reuse } = useStudio();
  const revision = useRevision();
  const [items, setItems] = useState<Creation[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!drawerOpen) return;
    let cancelled = false;
    fetch("/api/creations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { creations: [] }))
      .then((d) => !cancelled && setItems(d.creations ?? []))
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
  }, [drawerOpen, revision]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, setDrawerOpen]);

  const remove = async (c: Creation) => {
    if (!confirm("Delete this from My creations?")) return;
    setItems((list) => list?.filter((x) => x.id !== c.id) ?? null);
    const res = await fetch(`/api/creations/${encodeURIComponent(c.id)}`, { method: "DELETE" }).catch(() => null);
    // Put it back if the server couldn't delete it (404 means it's gone anyway).
    if (!res || (!res.ok && res.status !== 404)) {
      setItems((list) => (list ? [c, ...list].sort((a, b) => b.created_at.localeCompare(a.created_at)) : list));
      alert("Couldn't delete that. Try again.");
    }
  };

  // Collage picker: choose 2-6 images, then open the Collage studio with them.
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const togglePick = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 6 ? c : [...c, id]));
  const stopPicking = () => {
    setPicking(false);
    setChosen([]);
  };
  const openCollage = () => {
    const urls = chosen.map((id) => items?.find((c) => c.id === id)?.url).filter(Boolean) as string[];
    if (urls.length < 2) return;
    const q = new URLSearchParams();
    urls.forEach((u) => q.append("src", u));
    stopPicking();
    setDrawerOpen(false);
    router.push(`/collage?${q}`);
  };

  const shown = items?.filter((c) => (picking ? c.media_type === "image" : filter === "all" || c.media_type === filter));

  return (
    <>
      {drawerOpen && (
        <button
          aria-label="Close creations"
          className="fixed inset-0 z-40 bg-black/40"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside
        aria-hidden={!drawerOpen}
        className={clsx(
          "fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-rule bg-ink-2 text-ivory transition-transform",
          drawerOpen ? "translate-x-0 shadow-2xl" : "invisible translate-x-full",
        )}
      >
        <header className="flex items-center justify-between gap-3 border-b border-rule px-5 py-4">
          <h2 className="flex items-center gap-2 font-display text-xl italic">
            <Images className="size-4 text-gold" /> My creations
          </h2>
          <div className="flex items-center gap-1">
            {picking ? (
              <button onClick={stopPicking} className="px-2.5 py-1.5 text-[13px] text-stone hover:text-ivory">
                Cancel
              </button>
            ) : (
              <button
                onClick={() => setPicking(true)}
                className="flex items-center gap-1.5 border border-rule px-2.5 py-1.5 text-[13px] text-ivory/90 hover:border-ivory/40"
              >
                <LayoutDashboard className="size-3.5" /> Make a collage
              </button>
            )}
            <button onClick={() => setDrawerOpen(false)} className="p-1 text-stone hover:text-ivory" aria-label="Close">
              <X className="size-4" />
            </button>
          </div>
        </header>
        {picking && (
          <p className="border-b border-rule px-5 py-2.5 text-xs text-stone">
            Pick 2 to 6 images for your collage. <span className="text-gold tabular-nums">{chosen.length} selected</span>
          </p>
        )}

        <div className={clsx("flex gap-1 px-5 pt-3", picking && "hidden")}>
          {(["all", "image", "video", "audio", "3d"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={clsx(
                "px-3 py-1 text-xs capitalize transition-colors",
                filter === f ? "bg-ivory text-ink" : "text-stone hover:text-ivory",
              )}
            >
              {f === "all" ? "All" : f === "3d" ? "3D" : f === "audio" ? "Audio" : `${f}s`}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items === null && (
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="shimmer aspect-square" />
              ))}
            </div>
          )}
          {shown?.length === 0 && (
            <div className="mt-16 text-center text-sm text-stone">
              <ImageOff className="mx-auto mb-3 size-8 opacity-50" />
              Nothing here yet. Everything you make, in chat or in the studios, is saved here.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {shown?.map((c) => (
              <figure
                key={c.id}
                className={clsx(
                  "group relative overflow-hidden border bg-ink",
                  picking && chosen.includes(c.id) ? "border-gold" : "border-rule",
                )}
              >
                {picking && (
                  <button
                    type="button"
                    onClick={() => togglePick(c.id)}
                    aria-pressed={chosen.includes(c.id)}
                    aria-label={chosen.includes(c.id) ? "Remove from collage" : "Add to collage"}
                    className="absolute inset-0 z-10 flex items-start justify-end p-2"
                  >
                    <span
                      className={clsx(
                        "grid size-6 place-items-center border text-[11px] tabular-nums",
                        chosen.includes(c.id) ? "border-gold bg-gold text-ink" : "border-ivory/60 bg-ink/60 text-ivory",
                      )}
                    >
                      {chosen.includes(c.id) ? chosen.indexOf(c.id) + 1 : <Check className="size-3 opacity-0" />}
                    </span>
                  </button>
                )}
                {c.media_type === "video" ? (
                  <video
                    src={c.url}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                    onMouseLeave={(e) => e.currentTarget.pause()}
                    className="aspect-square w-full object-cover"
                  />
                ) : c.media_type === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.url}
                    alt={c.prompt ?? "Creation"}
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                ) : c.media_type === "3d" ? (
                  <ModelViewer src={c.url} className="aspect-square w-full" />
                ) : c.media_type === "audio" ? (
                  <div className="flex aspect-square flex-col items-center justify-center gap-3 bg-gradient-to-br from-accent/20 to-accent-2/10 p-3">
                    <Music className="size-8 text-accent" />
                    <audio src={c.url} controls className="w-full" />
                  </div>
                ) : (
                  <div className="grid aspect-square place-items-center text-xs text-muted">
                    {c.media_type}
                  </div>
                )}
                <figcaption className={clsx("absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100", picking && "hidden")}>
                  <button
                    onClick={() =>
                      reuse({
                        kind: c.media_type,
                        url: c.url,
                        mimeType: c.mime_type ?? undefined,
                        // Studio results aren't fal artifacts: send them by URL.
                        falArtifactId: c.fal_artifact_id.startsWith("studio-") ? undefined : c.fal_artifact_id,
                        name: c.prompt ?? undefined,
                      })
                    }
                    className="flex flex-1 items-center justify-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-black"
                  >
                    <Wand2 className="size-3" /> Use
                  </button>
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noreferrer"
                    download
                    onClick={onDownload(c.url)}
                    className="rounded-md bg-white/20 p-1.5 text-white hover:bg-white/30"
                    aria-label="Download"
                  >
                    <Download className="size-3" />
                  </a>
                  {c.thread_id && (
                    <Link
                      href={`/c/${c.thread_id}`}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-md bg-white/20 p-1.5 text-white hover:bg-white/30"
                      aria-label="Open chat"
                    >
                      <ExternalLink className="size-3" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void remove(c)}
                    className="rounded-md bg-white/20 p-1.5 text-white hover:bg-red-600/80"
                    aria-label="Delete"
                    title="Delete"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
        {picking && (
          <footer className="flex items-center justify-between gap-3 border-t border-rule px-5 py-3">
            <span className="text-xs text-stone tabular-nums">{chosen.length} of 6</span>
            <button
              onClick={openCollage}
              disabled={chosen.length < 2}
              className="flex items-center gap-2 bg-crimson px-4 py-2.5 text-[13px] tracking-[0.06em] text-ivory uppercase hover:bg-crimson-hover disabled:opacity-40"
            >
              <LayoutDashboard className="size-4" /> Make collage
            </button>
          </footer>
        )}
      </aside>
    </>
  );
}
