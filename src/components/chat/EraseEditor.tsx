"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Download, Eraser, Loader2, MessageSquarePlus, RotateCcw, Trash2, Undo2, X } from "lucide-react";
import { onDownload } from "@/lib/download";

type Point = { x: number; y: number };
type Stroke = { size: number; points: Point[] };

/** Longest side of the stroke canvas. The server scales it to the photo. */
const MAX_SIDE = 1536;
const PAINT = "#ff2a2a";

/**
 * Brush-to-erase editor for a generated image. The user paints over what to
 * remove; "Erase" sends only the strokes to /api/erase, which returns the same
 * photo with those areas removed. Each result becomes the new image, so the
 * user can keep erasing, step back, download it or use it in the chat.
 */
export function EraseEditor({
  src,
  onClose,
  onUseInChat,
}: {
  src: string;
  onClose: () => void;
  onUseInChat: (url: string) => void;
}) {
  const [versions, setVersions] = useState<string[]>([src]);
  const current = versions[versions.length - 1];
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [brush, setBrush] = useState(40);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<Stroke | null>(null);

  // Canvas resolution follows the image's natural size, capped at MAX_SIDE.
  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    setSize({ w: Math.round(w * k), h: Math.round(h * k) });
  };

  const redraw = useCallback((list: Stroke[]) => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = PAINT;
    ctx.fillStyle = PAINT;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of list) {
      ctx.lineWidth = s.size;
      if (s.points.length === 1) {
        ctx.beginPath();
        ctx.arc(s.points[0].x, s.points[0].y, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      s.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  }, []);

  useEffect(() => redraw(strokes), [strokes, size, redraw]);

  /** Pointer position in canvas pixels, plus the display→canvas scale. */
  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    const scale = c.width / r.width;
    return { p: { x: (e.clientX - r.left) * scale, y: (e.clientY - r.top) * scale }, scale };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { p, scale } = toCanvas(e);
    drawing.current = { size: brush * scale, points: [p] };
    redraw([...strokes, drawing.current]);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    drawing.current.points.push(toCanvas(e).p);
    redraw([...strokes, drawing.current]);
  };
  const onUp = () => {
    if (!drawing.current) return;
    const s = drawing.current;
    drawing.current = null;
    setStrokes((list) => [...list, s]);
  };

  const undoStroke = useCallback(() => setStrokes((l) => l.slice(0, -1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoStroke();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose, undoStroke]);

  const erase = async () => {
    const c = canvasRef.current;
    if (!c || !strokes.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/erase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: current, mask: c.toDataURL("image/png") }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Erase failed. Try again.");
      setVersions((v) => [...v, data.url!]);
      setStrokes([]);
      setSize(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const edited = versions.length > 1;

  return (
    <div role="dialog" aria-modal="true" aria-label="Erase part of the image" className="fixed inset-0 z-[60] flex flex-col bg-black/90">
      <header className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-ivory">
        <p className="flex items-center gap-2">
          <Eraser className="size-4 text-gold" />
          {busy ? "Erasing…" : strokes.length ? "Press Erase when you're done painting." : "Paint over anything you want to remove."}
        </p>
        <button
          onClick={onClose}
          disabled={busy}
          className="rounded-full bg-white/10 p-2 hover:bg-white/20 disabled:opacity-40"
          aria-label="Close"
        >
          <X className="size-5" />
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
        <div className="relative max-h-full max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={current}
            src={current}
            alt="Image to edit"
            onLoad={onImageLoad}
            draggable={false}
            className="block max-h-[calc(100dvh-11rem)] max-w-full select-none object-contain"
          />
          {size && (
            <canvas
              ref={canvasRef}
              width={size.w}
              height={size.h}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className={clsx("absolute inset-0 h-full w-full touch-none opacity-55", busy ? "cursor-wait" : "cursor-crosshair")}
            />
          )}
          {busy && (
            <div className="absolute inset-0 grid place-items-center bg-black/40">
              <Loader2 className="size-8 animate-spin text-ivory" />
            </div>
          )}
        </div>
      </div>

      {error && <p className="px-4 pb-2 text-center text-sm text-crimson-light">{error}</p>}

      <footer className="flex flex-wrap items-center justify-center gap-2 px-4 pb-5">
        <div
          role="toolbar"
          aria-label="Brush tools"
          className="flex items-center gap-1 rounded-xl border border-rule bg-ink-2/90 p-1 text-xs text-ivory/80"
        >
          <label className="flex items-center gap-2 px-2.5 py-1.5">
            Brush
            <input
              type="range"
              min={8}
              max={120}
              value={brush}
              onChange={(e) => setBrush(Number(e.target.value))}
              className="w-24 accent-crimson"
              aria-label="Brush size"
            />
          </label>
          <ToolBtn label="Undo stroke" onClick={undoStroke} disabled={!strokes.length || busy}>
            <Undo2 className="size-3.5" />
          </ToolBtn>
          <ToolBtn label="Clear" onClick={() => setStrokes([])} disabled={!strokes.length || busy}>
            <Trash2 className="size-3.5" />
          </ToolBtn>
          {edited && (
            <ToolBtn
              label="Undo erase"
              onClick={() => {
                setVersions((v) => v.slice(0, -1));
                setStrokes([]);
                setSize(null);
              }}
              disabled={busy}
            >
              <RotateCcw className="size-3.5" />
            </ToolBtn>
          )}
        </div>

        <button
          onClick={erase}
          disabled={!strokes.length || busy}
          className="flex items-center gap-1.5 rounded-xl bg-crimson px-4 py-2 text-sm font-medium text-ivory transition-colors hover:bg-crimson-hover disabled:opacity-40"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Eraser className="size-4" />}
          Erase
        </button>

        {edited && !busy && (
          <>
            <a
              href={current}
              download
              target="_blank"
              rel="noreferrer"
              onClick={onDownload(current, "erased")}
              className="flex items-center gap-1.5 rounded-xl border border-rule px-3 py-2 text-sm text-ivory/90 hover:border-ivory/40"
            >
              <Download className="size-4" /> Download
            </a>
            <button
              onClick={() => {
                onUseInChat(current);
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-rule px-3 py-2 text-sm text-ivory/90 hover:border-ivory/40"
            >
              <MessageSquarePlus className="size-4" /> Use in chat
            </button>
          </>
        )}
      </footer>
    </div>
  );
}

function ToolBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-white/[0.06] hover:text-ivory disabled:opacity-35 disabled:hover:bg-transparent"
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
