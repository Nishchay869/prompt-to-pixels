"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  Box,
  LayoutGrid,
  Clapperboard,
  Images,
  Wand2,
  LogIn,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
  SquarePen,
  Trash2,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import { useAccountChanged, useStudio } from "@/components/StudioProvider";
import { forgetThread, useRevision } from "@/lib/chat-store";

interface ThreadRow {
  id: string;
  title: string;
  updated_at: string;
}

const COLLAPSE_KEY = "gs-sidebar-collapsed";

export function ThreadSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const revision = useRevision();
  const {
    sidebarOpen,
    setSidebarOpen,
    setDrawerOpen,
    skills,
    runSkill,
    setSkillsOpen,
    openSkillEditor,
    auth,
  } = useStudio();
  const accountChanged = useAccountChanged();
  const [threads, setThreads] = useState<ThreadRow[] | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const activeId = pathname.startsWith("/c/") ? pathname.split("/")[2] : null;

  useEffect(() => {
    // Restore the desktop collapse preference after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/threads", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { threads: [] }))
      .then((d) => !cancelled && setThreads(d.threads ?? []))
      .catch(() => !cancelled && setThreads([]));
    return () => {
      cancelled = true;
    };
  }, [revision]);

  // Close the mobile drawer on navigation.
  useEffect(() => setSidebarOpen(false), [pathname, setSidebarOpen]);

  useEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? threads?.filter((t) => t.title.toLowerCase().includes(q)) : threads;
  }, [threads, query]);

  function toggleCollapsed() {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  }

  async function remove(id: string) {
    if (!confirm("Delete this chat and its creations?")) return;
    setThreads((t) => t?.filter((x) => x.id !== id) ?? null);
    await fetch(`/api/threads/${id}`, { method: "DELETE" });
    forgetThread(id);
    if (id === activeId) router.push("/");
  }

  // Collapsed is a desktop-only state; the mobile drawer is always full.
  const rail = collapsed && !sidebarOpen;

  return (
    <>
      {sidebarOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside
        className={clsx(
          "z-40 flex shrink-0 flex-col border-r border-border bg-panel/80 backdrop-blur transition-[width,transform] duration-200",
          "fixed inset-y-0 left-0 md:static md:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          rail ? "w-[60px]" : "w-64",
        )}
      >
        {/* Header: logo + search + collapse */}
        <div className={clsx("flex items-center pt-4 pb-3", rail ? "flex-col gap-3 px-2" : "justify-between px-3")}>
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight" aria-label="Prompt to Pixel home">
            <Logo />
            {!rail && (
              <span className="font-display text-lg font-normal tracking-normal whitespace-nowrap">
                Prompt to <em className="italic">Pixel</em>
              </span>
            )}
          </Link>
          <div className={clsx("flex items-center", rail ? "flex-col gap-1" : "gap-0.5")}>
            {!rail && (
              <IconButton label="Search chats" onClick={() => setSearching((s) => !s)} active={searching}>
                <Search className="size-4" />
              </IconButton>
            )}
            <IconButton
              label={rail ? "Expand sidebar" : "Collapse sidebar"}
              onClick={toggleCollapsed}
              className="hidden md:grid"
            >
              {rail ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </IconButton>
            <IconButton label="Close menu" onClick={() => setSidebarOpen(false)} className="md:hidden">
              <X className="size-4" />
            </IconButton>
          </div>
        </div>

        {/* Primary actions */}
        <div className={clsx("space-y-1", rail ? "px-2" : "px-3")}>
          <Link
            href="/"
            title="New creation"
            className={clsx(
              "group relative flex items-center gap-2 overflow-hidden text-sm",
              rail ? "size-10 justify-center" : "px-3 py-2.5",
              "border border-border text-fg transition-colors hover:border-fg/50",
            )}
          >
            <SquarePen className="size-4 text-muted transition-colors group-hover:text-fg" />
            {!rail && "New creation"}
          </Link>
          <button
            onClick={() => setDrawerOpen(true)}
            title="My creations"
            className={clsx(
              "flex items-center gap-2 rounded-xl text-sm text-muted hover:bg-panel-2 hover:text-fg",
              rail ? "size-10 justify-center" : "w-full px-3 py-2",
            )}
          >
            <Images className="size-4" />
            {!rail && "My creations"}
          </button>
          <Link
            href="/templates"
            title="Templates"
            aria-current={pathname === "/templates" ? "page" : undefined}
            className={clsx(
              "flex items-center gap-2 rounded-xl text-sm hover:bg-panel-2 hover:text-fg",
              pathname === "/templates" ? "bg-panel-2 text-fg" : "text-muted",
              rail ? "size-10 justify-center" : "w-full px-3 py-2",
            )}
          >
            <LayoutGrid className="size-4" />
            {!rail && "Templates"}
          </Link>
          <Link
            href="/enhance"
            title="Enhance a photo"
            aria-current={pathname === "/enhance" ? "page" : undefined}
            className={clsx(
              "flex items-center gap-2 rounded-xl text-sm hover:bg-panel-2 hover:text-fg",
              pathname === "/enhance" ? "bg-panel-2 text-fg" : "text-muted",
              rail ? "size-10 justify-center" : "w-full px-3 py-2",
            )}
          >
            <Wand2 className="size-4" />
            {!rail && "Enhance a photo"}
          </Link>
          <Link
            href="/animate"
            title="Photo to video"
            aria-current={pathname === "/animate" ? "page" : undefined}
            className={clsx(
              "flex items-center gap-2 rounded-xl text-sm hover:bg-panel-2 hover:text-fg",
              pathname === "/animate" ? "bg-panel-2 text-fg" : "text-muted",
              rail ? "size-10 justify-center" : "w-full px-3 py-2",
            )}
          >
            <Clapperboard className="size-4" />
            {!rail && "Photo to video"}
          </Link>
          <Link
            href="/3d"
            title="3D object video"
            aria-current={pathname === "/3d" ? "page" : undefined}
            className={clsx(
              "flex items-center gap-2 rounded-xl text-sm hover:bg-panel-2 hover:text-fg",
              pathname === "/3d" ? "bg-panel-2 text-fg" : "text-muted",
              rail ? "size-10 justify-center" : "w-full px-3 py-2",
            )}
          >
            <Box className="size-4" />
            {!rail && "3D object video"}
          </Link>
          {rail && (
            <button
              onClick={() => setSkillsOpen(true)}
              title="Skills"
              className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-panel-2 hover:text-fg"
            >
              <Zap className="size-4" />
            </button>
          )}
        </div>

        {!rail && (
          <>
            {searching && (
              <div className="mx-3 mt-3 flex items-center gap-2 rounded-lg border border-border bg-panel-2 px-2.5">
                <Search className="size-3.5 text-muted" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setQuery("");
                      setSearching(false);
                    }
                  }}
                  placeholder="Search chats"
                  aria-label="Search chats"
                  className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
                />
              </div>
            )}

            <div className="mt-5 flex items-center justify-between px-4">
              <span className="text-[11px] font-medium tracking-wider text-muted uppercase">Skills</span>
              <span className="flex items-center gap-0.5">
                <button
                  onClick={() => openSkillEditor({})}
                  className="rounded p-0.5 text-muted hover:text-fg"
                  aria-label="New skill"
                  title="New skill"
                >
                  <Plus className="size-3.5" />
                </button>
                <button
                  onClick={() => setSkillsOpen(true)}
                  className="rounded px-1 text-[11px] text-muted hover:text-fg"
                >
                  All
                </button>
              </span>
            </div>
            <div className="mt-1.5 space-y-0.5 px-2">
              {skills === null && <div className="shimmer mx-1 h-8 rounded-lg" />}
              {skills?.slice(0, 4).map((k) => (
                <button
                  key={k.id}
                  onClick={() => runSkill(k)}
                  title={`Run “${k.name}”${k.needs_media ? " (asks for your media)" : ""}`}
                  className="group flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-muted hover:bg-panel-2/70 hover:text-fg"
                >
                  <Zap className="size-3.5 shrink-0 text-accent/80" />
                  <span className="truncate">{k.name}</span>
                  <span className="ml-auto text-[10px] opacity-0 group-hover:opacity-100">Run</span>
                </button>
              ))}
            </div>

            <div className="mt-5 px-4 text-[11px] font-medium tracking-wider text-muted uppercase">
              Recents
            </div>
            <nav className="mt-1.5 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
              {threads === null &&
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="shimmer mx-1 my-1 h-8 rounded-lg" />
                ))}
              {threads?.length === 0 && <EmptyHistory />}
              {threads && threads.length > 0 && shown?.length === 0 && (
                <p className="px-3 py-2 text-sm text-muted">No chats match “{query}”.</p>
              )}
              {shown?.map((t) => (
                <div
                  key={t.id}
                  className={clsx(
                    "group flex items-center rounded-lg text-sm",
                    t.id === activeId
                      ? "bg-panel-2 text-fg"
                      : "text-muted hover:bg-panel-2/70 hover:text-fg",
                  )}
                >
                  <Link href={`/c/${t.id}`} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2">
                    <MessageSquare className="size-3.5 shrink-0 opacity-60" />
                    <span className="truncate">{t.title || "Untitled"}</span>
                  </Link>
                  <button
                    onClick={() => remove(t.id)}
                    className="mr-1 rounded p-1 opacity-0 group-hover:opacity-100 hover:text-danger focus:opacity-100"
                    aria-label={`Delete ${t.title}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </nav>

            <AccountFooter
              auth={auth}
              signInHref={loginHref(pathname)}
              onSignOut={async () => {
                await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => {});
                await accountChanged("/");
              }}
            />
          </>
        )}
        {rail && (
          <div className="mt-auto flex justify-center pb-3">
            <Link
              href={loginHref(pathname)}
              title={auth.user ? auth.user.email ?? "Account" : "Sign in"}
              aria-label={auth.user ? "Account" : "Sign in"}
              className="grid size-10 place-items-center rounded-xl text-muted hover:bg-panel-2 hover:text-fg"
            >
              {auth.user ? <UserRound className="size-4" /> : <LogIn className="size-4" />}
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}

function loginHref(pathname: string) {
  return `/login?next=${encodeURIComponent(pathname || "/")}`;
}

function AccountFooter({
  auth,
  signInHref,
  onSignOut,
}: {
  auth: ReturnType<typeof useStudio>["auth"];
  signInHref: string;
  onSignOut: () => void;
}) {
  if (auth.user) {
    return (
      <div className="flex items-center gap-2 border-t border-border px-3 py-2.5">
        <span className="bg-aurora grid size-7 shrink-0 place-items-center rounded-full text-accent-fg">
          <UserRound className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs">{auth.user.email ?? "Signed in"}</span>
        <button
          onClick={onSignOut}
          className="grid size-7 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="size-3.5" />
        </button>
      </div>
    );
  }
  return (
    <div className="border-t border-border px-3 py-2.5">
      <Link
        href={signInHref}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-border py-2 text-sm hover:border-accent/60"
      >
        <LogIn className="size-4" /> Sign in
      </Link>
      <p className="mt-2 text-center text-xs text-muted">Guest session · saved in this browser</p>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
  active,
  className,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={clsx(
        "grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg",
        active && "bg-panel-2 text-fg",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Prompt to Pixel mark: a serif "P" with one clay pixel. */
function Logo() {
  return (
    <span aria-hidden className="relative grid size-8 place-items-center bg-fg font-display text-xl leading-none text-bg">
      P
      <span className="absolute right-1 bottom-1 size-1.5 bg-clay" />
    </span>
  );
}

function EmptyHistory() {
  return (
    <div className="mt-10 flex flex-col items-center px-4 text-center">
      <div className="relative mb-4 h-16 w-20">
        <div className="absolute top-1 left-1 h-12 w-14 -rotate-6 rounded-lg border border-border bg-panel-2" />
        <div className="absolute top-2 left-5 grid h-12 w-14 rotate-6 place-items-center rounded-lg border border-accent/30 bg-gradient-to-br from-accent/25 to-accent-2/15">
          <Images className="size-5 text-accent" />
        </div>
      </div>
      <p className="text-sm text-fg/80">No chats yet</p>
      <p className="mt-1 text-xs text-muted">Your creations and conversations will appear here.</p>
    </div>
  );
}
