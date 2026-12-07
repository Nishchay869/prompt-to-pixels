"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, Box, Clapperboard, Coins, ExternalLink, ImageIcon, Music, X } from "lucide-react";
import { useRevision } from "@/lib/chat-store";
import { money } from "@/lib/money";
import type { ChatCost, CreditsInfo } from "@/lib/types";

const LOW_BALANCE = 1; // USD

/**
 * Header badge: fal credit balance (or total spend when the balance can't be
 * read). Opens a panel with this chat's cost breakdown and overall spend.
 * Refreshes after every run (chat-store revision).
 */
export function CreditsBadge({ threadId }: { threadId: string | null }) {
  const revision = useRevision();
  const [info, setInfo] = useState<CreditsInfo | null>(null);
  const [chat, setChat] = useState<ChatCost | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/credits", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: CreditsInfo | null) => !cancelled && d && setInfo(d))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Also refetch when the panel opens, so totals are never a run behind.
  }, [revision, open]);

  useEffect(() => {
    if (!open || !threadId) return;
    let cancelled = false;
    fetch(`/api/threads/${threadId}/cost`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ChatCost | null) => !cancelled && setChat(d))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, threadId, revision]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!info) return null;
  const low = info.balance !== null && info.balance.amount < LOW_BALANCE;
  const label = info.balance ? money(info.balance.amount, info.balance.currency) : `${money(info.spent)} spent`;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={info.balance ? `Credits: ${label}` : `Spent: ${label}`}
        className={clsx(
          "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm tabular-nums transition-colors",
          low ? "border-danger/50 text-danger" : "border-border text-muted hover:text-fg",
        )}
      >
        {low ? <AlertTriangle className="size-4" /> : <Coins className="size-4 text-accent" />}
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Credits and usage"
          className="absolute right-0 z-40 mt-2 w-[min(92vw,320px)] rounded-2xl border border-border bg-panel p-4 shadow-2xl shadow-black/60"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium">Credits &amp; usage</p>
            <button onClick={() => setOpen(false)} className="rounded-md p-1 text-muted hover:bg-panel-2" aria-label="Close">
              <X className="size-3.5" />
            </button>
          </div>

          <div className={clsx("rounded-xl border p-3", low ? "border-danger/40 bg-danger/10" : "border-border bg-panel-2/60")}>
            <p className="text-xs text-muted">fal balance</p>
            {info.balance ? (
              <p className={clsx("text-2xl font-semibold tabular-nums", low && "text-danger")}>
                {money(info.balance.amount, info.balance.currency)}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted">{info.balanceNote}</p>
            )}
            {low && <p className="mt-1 text-xs text-danger">Running low. Generations stop when credit runs out.</p>}
          </div>

          {threadId && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-muted">This chat</p>
              {!chat ? (
                <div className="shimmer h-16 rounded-xl" />
              ) : (
                <div className="rounded-xl border border-border p-3">
                  <p className="text-lg font-semibold tabular-nums">{money(chat.total)}</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-muted">
                    <Row icon={<ImageIcon className="size-3" />} label="Images" count={chat.counts.image} cost={chat.costs.image} />
                    <Row icon={<Clapperboard className="size-3" />} label="Videos" count={chat.counts.video} cost={chat.costs.video} />
                    <Row icon={<Music className="size-3" />} label="Audio" count={chat.counts.audio} cost={chat.costs.audio} />
                    <Row icon={<Box className="size-3" />} label="3D" count={chat.counts.model3d} cost={chat.costs.model3d} />
                  </ul>
                  {chat.unpriced > 0 && (
                    <p className="mt-2 text-[11px] text-muted">{chat.unpriced} request(s) had no price yet and aren&apos;t included.</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between text-xs text-muted">
            <span>All chats</span>
            <span className="tabular-nums">
              {money(info.spent)} · {info.runs} run{info.runs === 1 ? "" : "s"}
            </span>
          </div>

          <a
            href="https://fal.ai/dashboard/billing"
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-sm hover:border-accent/60"
          >
            Top up on fal <ExternalLink className="size-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}

function Row({ icon, label, count, cost }: { icon: React.ReactNode; label: string; count: number; cost: number }) {
  return (
    <li className="flex items-center gap-1.5">
      {icon}
      <span>
        {label} {count > 0 && <span className="text-fg/80">×{count}</span>}
      </span>
      <span className="ml-auto tabular-nums">{money(cost)}</span>
    </li>
  );
}
