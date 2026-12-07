"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { bumpRevision, resetChats } from "@/lib/chat-store";
import type { Attachment, Skill } from "@/lib/types";

export interface AuthState {
  /** Login is available only when Supabase Auth is configured. */
  enabled: boolean;
  user: { email: string | null } | null;
  loaded: boolean;
}

/** What the skill editor opens with: an existing skill or a draft. */
export type SkillDraft = Partial<Skill> & { prompt?: string };

interface StudioContextValue {
  /** Attachments staged in the composer (uploads or reused creations). */
  attachments: Attachment[];
  setAttachments: (fn: (prev: Attachment[]) => Attachment[]) => void;
  /** Stage a creation for reuse and focus the composer. */
  reuse: (a: Attachment) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  /** Composer registers a focus callback so other panels can focus it. */
  registerFocus: (fn: () => void) => void;
  focusComposer: () => void;

  // Skills
  skills: Skill[] | null;
  refreshSkills: () => void;
  skillEditor: SkillDraft | null;
  openSkillEditor: (draft: SkillDraft | null) => void;
  skillsOpen: boolean;
  setSkillsOpen: (open: boolean) => void;
  /** The chat view registers how to run a skill (one click). */
  registerSkillRunner: (fn: (skill: Skill) => void) => void;
  runSkill: (skill: Skill) => void;

  // Auth
  auth: AuthState;
  refreshAuth: () => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: ReactNode }) {
  const [attachments, setAtt] = useState<Attachment[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [focusFn, setFocusFn] = useState<(() => void) | null>(null);

  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [skillsVersion, setSkillsVersion] = useState(0);
  const [skillEditor, setSkillEditor] = useState<SkillDraft | null>(null);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const runnerRef = useRef<((s: Skill) => void) | null>(null);

  const [auth, setAuth] = useState<AuthState>({ enabled: false, user: null, loaded: false });

  const setAttachments = useCallback(
    (fn: (prev: Attachment[]) => Attachment[]) => setAtt(fn),
    [],
  );
  const registerFocus = useCallback((fn: () => void) => setFocusFn(() => fn), []);
  const focusComposer = useCallback(() => focusFn?.(), [focusFn]);

  const reuse = useCallback(
    (a: Attachment) => {
      setAtt((prev) =>
        prev.some((p) => p.url === a.url) ? prev : [...prev, a].slice(-8),
      );
      setDrawerOpen(false);
      focusFn?.();
    },
    [focusFn],
  );

  // Skills list (refetched after edits and sign-in/out).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/skills", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { skills: [] }))
      .then((d) => !cancelled && setSkills(d.skills ?? []))
      .catch(() => !cancelled && setSkills([]));
    return () => {
      cancelled = true;
    };
  }, [skillsVersion]);
  const refreshSkills = useCallback(() => setSkillsVersion((v) => v + 1), []);

  const openSkillEditor = useCallback((draft: SkillDraft | null) => setSkillEditor(draft), []);
  const registerSkillRunner = useCallback((fn: (s: Skill) => void) => {
    runnerRef.current = fn;
  }, []);
  const runSkill = useCallback((skill: Skill) => {
    setSkillsOpen(false);
    setSidebarOpen(false);
    runnerRef.current?.(skill);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/session", { cache: "no-store" });
      const d = await r.json();
      setAuth({ enabled: Boolean(d.enabled), user: d.user ?? null, loaded: true });
    } catch {
      setAuth((a) => ({ ...a, loaded: true }));
    }
  }, []);
  useEffect(() => {
    // Initial session check after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshAuth();
  }, [refreshAuth]);

  const value = useMemo(
    () => ({
      attachments,
      setAttachments,
      reuse,
      drawerOpen,
      setDrawerOpen,
      sidebarOpen,
      setSidebarOpen,
      registerFocus,
      focusComposer,
      skills,
      refreshSkills,
      skillEditor,
      openSkillEditor,
      skillsOpen,
      setSkillsOpen,
      registerSkillRunner,
      runSkill,
      auth,
      refreshAuth,
    }),
    [
      attachments, setAttachments, reuse, drawerOpen, sidebarOpen, registerFocus, focusComposer,
      skills, refreshSkills, skillEditor, openSkillEditor, skillsOpen, registerSkillRunner, runSkill,
      auth, refreshAuth,
    ],
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

/**
 * After signing in or out, ownership of chats/creations/skills changes:
 * reload the session and every cached list, then go to `to`.
 */
export function useAccountChanged() {
  const { refreshAuth, refreshSkills } = useStudio();
  const router = useRouter();
  return useCallback(
    async (to: string) => {
      await refreshAuth();
      resetChats();
      bumpRevision();
      refreshSkills();
      router.push(to);
      router.refresh();
    },
    [refreshAuth, refreshSkills, router],
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error("useStudio must be used inside <StudioProvider>");
  return ctx;
}
