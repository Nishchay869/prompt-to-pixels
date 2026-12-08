"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  Frame,
  LayoutDashboard,
  Sparkle,
  Box,
  LayoutGrid,
  Clapperboard,
  Images,
  Wand2,
  LogIn,
  LogOut,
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

  // ⌘⇧O / Ctrl⇧O: start a new chat from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        setSidebarOpen(false);
        router.push("/");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, setSidebarOpen]);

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

  // The app sidebar is for members. Visitors get a clean, full-width site.
  const member = auth.loaded && (Boolean(auth.user) || !auth.enabled);
  if (!member) return null;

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
          "z-40 flex shrink-0 flex-col border-r border-rule bg-ink-2 transition-[width,transform] duration-200",
          "fixed inset-y-0 left-0 md:static md:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          rail ? "w-[60px]" : "w-64",
        )}
      >
        {/* Header: logo + search + collapse */}
        <div className={clsx("flex items-center pt-4 pb-3", rail ? "flex-col gap-3 px-2" : "justify-between px-3")}>
          {!rail && (
            <Link href="/" className="font-display text-lg whitespace-nowrap text-ivory" aria-label="Prompt to Pixel home">
              Prompt to <em className="italic">Pixel</em>
            </Link>
          )}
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
            title="New chat (⌘⇧O)"
            className={clsx(
              "group relative flex items-center gap-2 overflow-hidden text-sm",
              rail ? "size-10 justify-center" : "px-3 py-2.5",
              "border border-rule text-ivory transition-colors hover:border-ivory/40",
            )}
          >
            {rail && <SquarePen className="size-4 text-stone transition-colors group-hover:text-gold" />}
            {!rail && (
              <>
                New chat
                <kbd className="ml-auto font-sans text-[11px] tracking-wider text-stone">⌘⇧O</kbd>
              </>
            )}
          </Link>
          <button
            onClick={() => setDrawerOpen(true)}
            title="My creations"
            className={navRow(false, rail)}
          >
            <Images className="size-4" />
            {!rail && "My creations"}
          </button>
          <Link
            href="/templates"
            title="Templates"
            aria-current={pathname === "/templates" ? "page" : undefined}
            className={navRow(pathname === "/templates", rail)}
          >
            <LayoutGrid className="size-4" />
            {!rail && "Templates"}
          </Link>
          {!rail && <GroupLabel>Studio</GroupLabel>}
          <Link
            href="/enhance"
            title="Enhance a photo"
            aria-current={pathname === "/enhance" ? "page" : undefined}
            className={navRow(pathname === "/enhance", rail)}
          >
            <Wand2 className="size-4" />
            {!rail && "Enhance a photo"}
          </Link>
          <Link
            href="/retouch"
            title="Retouch"
            aria-current={pathname === "/retouch" ? "page" : undefined}
            className={navRow(pathname === "/retouch", rail)}
          >
            <Sparkle className="size-4" />
            {!rail && "Retouch"}
          </Link>
          <Link
            href="/extend"
            title="Extend to any ratio"
            aria-current={pathname === "/extend" ? "page" : undefined}
            className={navRow(pathname === "/extend", rail)}
          >
            <Frame className="size-4" />
            {!rail && "Extend to any ratio"}
          </Link>
          <Link
            href="/collage"
            title="Make a collage"
            aria-current={pathname === "/collage" ? "page" : undefined}
            className={navRow(pathname === "/collage", rail)}
          >
            <LayoutDashboard className="size-4" />
            {!rail && "Make a collage"}
          </Link>
          <Link
            href="/animate"
            title="Photo to video"
            aria-current={pathname === "/animate" ? "page" : undefined}
            className={navRow(pathname === "/animate", rail)}
          >
            <Clapperboard className="size-4" />
            {!rail && "Photo to video"}
          </Link>
          <Link
            href="/3d"
            title="3D object video"
            aria-current={pathname === "/3d" ? "page" : undefined}
            className={navRow(pathname === "/3d", rail)}
          >
            <Box className="size-4" />
            {!rail && "3D object video"}
          </Link>
          {rail && (
            <button
              onClick={() => setSkillsOpen(true)}
              title="Skills"
              className={navRow(false, true)}
            >
              <Zap className="size-4" />
            </button>
          )}
        </div>

        {!rail && (
          <>
            {searching && (
              <div className="mx-3 mt-3 flex items-center gap-2 border border-rule px-2.5 focus-within:border-ivory/40">
                <Search className="size-3.5 text-stone" />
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
                  className="h-8 min-w-0 flex-1 bg-transparent text-sm text-ivory outline-none placeholder:text-stone/70"
                />
              </div>
            )}

            <div className="mt-6 flex items-center gap-3 px-4">
              <span className="text-[11px] tracking-[0.16em] text-stone uppercase">Skills</span>
              <span aria-hidden className="h-px flex-1 bg-rule" />
              <span className="flex items-center gap-0.5">
                <button
                  onClick={() => openSkillEditor({})}
                  className="p-0.5 text-stone hover:text-ivory"
                  aria-label="New skill"
                  title="New skill"
                >
                  <Plus className="size-3.5" />
                </button>
                <button
                  onClick={() => setSkillsOpen(true)}
                  className="px-1 text-[11px] text-stone hover:text-ivory"
                >
                  All
                </button>
              </span>
            </div>
            <div className="mt-1.5 space-y-0.5 px-2">
              {skills === null && <div className="shimmer mx-1 h-8" />}
              {skills?.slice(0, 4).map((k) => (
                <button
                  key={k.id}
                  onClick={() => runSkill(k)}
                  title={`Run “${k.name}”${k.needs_media ? " (asks for your media)" : ""}`}
                  className="group flex w-full items-center gap-3 py-[7px] pr-3 pl-2 text-left text-sm text-stone transition-colors before:h-px before:w-2.5 before:shrink-0 before:bg-ivory/25 before:transition-all hover:text-ivory hover:before:w-4 hover:before:bg-gold"
                >
                  <span className="truncate">{k.name}</span>
                  <span className="ml-auto text-[10px] tracking-[0.12em] text-gold uppercase opacity-0 transition-opacity group-hover:opacity-100">Run</span>
                </button>
              ))}
            </div>

            <div className="mt-6 flex items-center gap-3 px-4">
              <span className="text-[11px] tracking-[0.16em] text-stone uppercase">Recents</span>
              <span aria-hidden className="h-px flex-1 bg-rule" />
            </div>
            <nav className="mt-1.5 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
              {threads === null &&
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="shimmer mx-1 my-1 h-8" />
                ))}
              {threads?.length === 0 && <EmptyHistory />}
              {threads && threads.length > 0 && shown?.length === 0 && (
                <p className="px-3 py-2 text-sm text-stone">No chats match “{query}”.</p>
              )}
              {shown?.map((t) => (
                <div
                  key={t.id}
                  className={clsx(
                    "group flex items-center text-sm transition-colors",
                    t.id === activeId ? "text-ivory" : "text-stone hover:text-ivory",
                  )}
                >
                  <Link
                    href={`/c/${t.id}`}
                    className={clsx(
                      "flex min-w-0 flex-1 items-center gap-3 py-[7px] pr-1 pl-2 before:h-px before:shrink-0 before:transition-all before:duration-200",
                      t.id === activeId ? "before:w-5 before:bg-gold" : "before:w-2.5 before:bg-ivory/25 group-hover:before:w-4 group-hover:before:bg-ivory/60",
                    )}
                  >
                    <span className="truncate">{t.title || "Untitled"}</span>
                  </Link>
                  <button
                    onClick={() => remove(t.id)}
                    className="mr-1 p-1 text-stone opacity-0 transition-opacity group-hover:opacity-100 hover:text-crimson-light focus:opacity-100"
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

/**
 * Sidebar nav row. Full width: no icons, a hairline tick before each label
 * that grows into a gold dash on the current page (the docs-sidebar pattern
 * from 21st.dev's "Animated Sidebar"). Collapsed rail: icon only.
 */
function navRow(active: boolean, rail: boolean) {
  if (rail) {
    return clsx(
      "relative flex size-10 items-center justify-center transition-colors",
      active ? "bg-white/[0.04] text-ivory" : "text-stone hover:bg-white/[0.03] hover:text-ivory",
    );
  }
  return clsx(
    "group flex w-full items-center gap-3 py-[7px] pr-3 pl-1 text-left text-sm transition-colors [&>svg]:hidden",
    "before:h-px before:shrink-0 before:transition-all before:duration-200",
    active
      ? "text-ivory before:w-5 before:bg-gold"
      : "text-stone before:w-2.5 before:bg-ivory/25 hover:text-ivory hover:before:w-4 hover:before:bg-ivory/60",
  );
}

/** Small-caps group heading with a hairline, matching Skills and Recents. */
function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 pt-4 pb-1 pl-1">
      <span className="text-[11px] tracking-[0.16em] text-stone uppercase">{children}</span>
      <span aria-hidden className="h-px flex-1 bg-rule" />
    </div>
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
      <div className="flex items-center gap-2.5 border-t border-rule px-3 py-3">
        <span className="grid size-7 shrink-0 place-items-center border border-rule font-display text-sm text-gold italic">
          {(auth.user.email ?? "?").charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-stone">{auth.user.email ?? "Signed in"}</span>
        <button
          onClick={onSignOut}
          className="grid size-7 place-items-center text-stone transition-colors hover:text-ivory"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="size-3.5" />
        </button>
      </div>
    );
  }
  return (
    <div className="border-t border-rule px-3 py-3">
      <Link
        href={signInHref}
        className="flex w-full items-center justify-center gap-2 border border-rule py-2 text-sm text-ivory transition-colors hover:border-ivory/40"
      >
        <LogIn className="size-4" /> Sign in
      </Link>
      <p className="mt-2 text-center text-xs text-stone">Guest session · saved in this browser</p>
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
        "grid size-8 place-items-center text-stone transition-colors hover:text-ivory",
        active && "text-ivory",
        className,
      )}
    >
      {children}
    </button>
  );
}

function EmptyHistory() {
  return (
    <div className="mt-10 flex flex-col items-center px-4 text-center">
      <div className="relative mb-4 h-16 w-20">
        <div className="absolute top-1 left-1 h-12 w-14 -rotate-6 border border-rule bg-white/[0.02]" />
        <div className="absolute top-2 left-5 grid h-12 w-14 rotate-6 place-items-center border border-rule bg-ink-2">
          <Images className="size-5 text-stone" />
        </div>
      </div>
      <p className="font-display text-base text-ivory italic">No chats yet</p>
      <p className="mt-1 text-xs text-stone">Your creations and conversations will appear here.</p>
    </div>
  );
}
