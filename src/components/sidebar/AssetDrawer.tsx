"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Download, ExternalLink, ImageOff, Images, Music, Trash2, Wand2, X } from "lucide-react";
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

  const shown = items?.filter((c) => filter === "all" || c.media_type === filter);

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
          "fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-panel transition-transform",
          drawerOpen ? "translate-x-0 shadow-2xl" : "invisible translate-x-full",
        )}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <Images className="size-4" /> My creations
          </h2>
          <button
            onClick={() => setDrawerOpen(false)}
            className="rounded-md p-1 text-muted hover:bg-panel-2"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="flex gap-1 px-5 pt-3">
          {(["all", "image", "video", "audio", "3d"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={clsx(
                "rounded-full px-3 py-1 text-xs capitalize",
                filter === f ? "bg-fg text-bg" : "text-muted hover:bg-panel-2",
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
                <div key={i} className="shimmer aspect-square rounded-xl" />
              ))}
            </div>
          )}
          {shown?.length === 0 && (
            <div className="mt-16 text-center text-sm text-muted">
              <ImageOff className="mx-auto mb-3 size-8 opacity-50" />
              Nothing here yet. Everything you make, in chat or in the studios, is saved here.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {shown?.map((c) => (
              <figure
                key={c.id}
                className="group relative overflow-hidden rounded-xl border border-border bg-panel-2"
              >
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
                <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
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
      </aside>
    </>
  );
}
