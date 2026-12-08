import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./supabase-env";
import type {
  AgentAnswer,
  AgentSnapshot,
  Attachment,
  Creation,
  Message,
  MessageStatus,
  Skill,
  Thread,
} from "./types";

/**
 * Data access for threads, messages and creations.
 *
 * Production: Supabase Postgres via the service-role key (server only). Every
 * query is scoped by the guest id from the session cookie, so RLS can stay
 * locked down with no public policies (see supabase/schema.sql).
 *
 * Local fallback: when Supabase env vars are absent, an in-memory store keeps
 * the app fully usable for development. It does not survive restarts.
 */

/**
 * Title of the hidden chat that holds studio results when the database still
 * requires every creation to belong to a chat (see lib/creations.ts). It is
 * never listed in the sidebar.
 */
export const STUDIO_THREAD_TITLE = "__studio__";

export interface Repo {
  readonly kind: "supabase" | "memory";
  /** The owner's chats, without the hidden studio chat. */
  listThreads(guestId: string): Promise<Thread[]>;
  /** The owner's oldest chat with this exact title, if any. */
  findThreadByTitle(guestId: string, title: string): Promise<Thread | null>;
  getThread(guestId: string, id: string): Promise<Thread | null>;
  createThread(guestId: string, title: string): Promise<Thread>;
  updateThread(
    id: string,
    patch: Partial<Pick<Thread, "title" | "fal_conversation_id">>,
  ): Promise<void>;
  deleteThread(guestId: string, id: string): Promise<void>;

  listMessages(threadId: string): Promise<Message[]>;
  getMessage(guestId: string, id: string): Promise<Message | null>;
  insertMessage(input: {
    thread_id: string;
    role: Message["role"];
    text: string;
    attachments?: Attachment[];
    status: MessageStatus;
  }): Promise<Message>;
  updateMessage(
    id: string,
    patch: Partial<{
      response_id: string;
      status: MessageStatus;
      snapshot: AgentSnapshot;
      answers: Record<string, AgentAnswer>;
    }>,
  ): Promise<void>;

  upsertCreations(
    rows: Omit<Creation, "id" | "created_at">[],
  ): Promise<void>;
  listCreations(guestId: string, limit?: number): Promise<Creation[]>;
  /** Remove one of the owner's creations; returns it, or null if not theirs. */
  deleteCreation(guestId: string, id: string): Promise<Creation | null>;

  listSkills(ownerId: string): Promise<Skill[]>;
  createSkill(ownerId: string, input: SkillInput): Promise<Skill>;
  updateSkill(ownerId: string, id: string, input: SkillInput): Promise<Skill | null>;
  deleteSkill(ownerId: string, id: string): Promise<void>;

  /** Point a creation at its permanent (Supabase Storage) URL. */
  setCreationUrl(ownerId: string, falArtifactId: string, url: string): Promise<void>;

  /** Move a guest's data to a signed-in user (first sign-in). */
  claimGuestData(guestId: string, userId: string): Promise<void>;
}

export type SkillInput = Pick<Skill, "name" | "description" | "prompt" | "options" | "needs_media">;

// ---------------------------------------------------------------------------
// Supabase implementation
// ---------------------------------------------------------------------------

function supabaseRepo(sb: SupabaseClient): Repo {
  const must = <T>(res: { data: T; error: { message: string } | null }) => {
    if (res.error) throw new Error(`Supabase: ${res.error.message}`);
    return res.data;
  };

  return {
    kind: "supabase",

    async listThreads(guestId) {
      return must(
        await sb
          .from("threads")
          .select("*")
          .eq("guest_id", guestId)
          .neq("title", STUDIO_THREAD_TITLE)
          .order("updated_at", { ascending: false })
          .limit(100),
      ) as Thread[];
    },

    async findThreadByTitle(guestId, title) {
      return must(
        await sb
          .from("threads")
          .select("*")
          .eq("guest_id", guestId)
          .eq("title", title)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
      ) as Thread | null;
    },

    async getThread(guestId, id) {
      if (!isUuid(id)) return null;
      return must(
        await sb
          .from("threads")
          .select("*")
          .eq("guest_id", guestId)
          .eq("id", id)
          .maybeSingle(),
      ) as Thread | null;
    },

    async createThread(guestId, title) {
      return must(
        await sb
          .from("threads")
          .insert({ guest_id: guestId, title })
          .select("*")
          .single(),
      ) as Thread;
    },

    async updateThread(id, patch) {
      must(
        await sb
          .from("threads")
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq("id", id),
      );
    },

    async deleteThread(guestId, id) {
      if (!isUuid(id)) return;
      must(
        await sb.from("threads").delete().eq("guest_id", guestId).eq("id", id),
      );
    },

    async listMessages(threadId) {
      return must(
        await sb
          .from("messages")
          .select("*")
          .eq("thread_id", threadId)
          .order("created_at", { ascending: true }),
      ) as Message[];
    },

    async getMessage(guestId, id) {
      if (!isUuid(id)) return null;
      const row = must(
        await sb
          .from("messages")
          .select("*, threads!inner(guest_id)")
          .eq("id", id)
          .eq("threads.guest_id", guestId)
          .maybeSingle(),
      ) as (Message & { threads?: unknown }) | null;
      if (!row) return null;
      delete row.threads;
      return row;
    },

    async insertMessage(input) {
      return must(
        await sb
          .from("messages")
          .insert({ attachments: [], ...input })
          .select("*")
          .single(),
      ) as Message;
    },

    async updateMessage(id, patch) {
      must(await sb.from("messages").update(patch).eq("id", id));
    },

    async upsertCreations(rows) {
      if (!rows.length) return;
      must(
        await sb
          .from("creations")
          .upsert(rows, { onConflict: "guest_id,fal_artifact_id" }),
      );
    },

    async listCreations(guestId, limit = 120) {
      return must(
        await sb
          .from("creations")
          .select("*")
          .eq("guest_id", guestId)
          .order("created_at", { ascending: false })
          .limit(limit),
      ) as Creation[];
    },

    async deleteCreation(guestId, id) {
      if (!isUuid(id)) return null;
      return must(
        await sb
          .from("creations")
          .delete()
          .eq("guest_id", guestId)
          .eq("id", id)
          .select("*")
          .maybeSingle(),
      ) as Creation | null;
    },

    async listSkills(ownerId) {
      return must(
        await sb
          .from("skills")
          .select("id,name,description,prompt,options,needs_media,created_at")
          .eq("guest_id", ownerId)
          .order("created_at", { ascending: false }),
      ) as Skill[];
    },

    async createSkill(ownerId, input) {
      return must(
        await sb
          .from("skills")
          .insert({ ...input, guest_id: ownerId })
          .select("id,name,description,prompt,options,needs_media,created_at")
          .single(),
      ) as Skill;
    },

    async updateSkill(ownerId, id, input) {
      if (!isUuid(id)) return null;
      return must(
        await sb
          .from("skills")
          .update({ ...input, updated_at: new Date().toISOString() })
          .eq("guest_id", ownerId)
          .eq("id", id)
          .select("id,name,description,prompt,options,needs_media,created_at")
          .maybeSingle(),
      ) as Skill | null;
    },

    async deleteSkill(ownerId, id) {
      if (!isUuid(id)) return;
      must(await sb.from("skills").delete().eq("guest_id", ownerId).eq("id", id));
    },

    async setCreationUrl(ownerId, falArtifactId, url) {
      must(
        await sb
          .from("creations")
          .update({ url })
          .eq("guest_id", ownerId)
          .eq("fal_artifact_id", falArtifactId),
      );
    },

    async claimGuestData(guestId, userId) {
      if (guestId === userId) return;
      for (const table of ["threads", "creations", "skills"]) {
        must(await sb.from(table).update({ guest_id: userId }).eq("guest_id", guestId));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// In-memory implementation (development fallback)
// ---------------------------------------------------------------------------

interface MemoryState {
  threads: Map<string, Thread>;
  messages: Map<string, Message>;
  creations: Map<string, Creation>;
  skills: Map<string, Skill & { guest_id: string }>;
}

function stripOwner(k: Skill & { guest_id: string }): Skill {
  const out: Skill & { guest_id?: string } = { ...k };
  delete out.guest_id;
  return out;
}

function memoryRepo(): Repo {
  // Survive Next.js dev hot reloads.
  const g = globalThis as unknown as { __promptToPixelMem?: MemoryState };
  const s = (g.__promptToPixelMem ??= {
    threads: new Map(),
    messages: new Map(),
    creations: new Map(),
    skills: new Map(),
  });
  const now = () => new Date().toISOString();
  const byDateDesc = <T extends { created_at: string }>(a: T, b: T) =>
    b.created_at.localeCompare(a.created_at);

  return {
    kind: "memory",

    async listThreads(guestId) {
      return [...s.threads.values()]
        .filter((t) => t.guest_id === guestId && t.title !== STUDIO_THREAD_TITLE)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
    async findThreadByTitle(guestId, title) {
      return (
        [...s.threads.values()]
          .filter((t) => t.guest_id === guestId && t.title === title)
          .sort((a, b) => a.created_at.localeCompare(b.created_at))[0] ?? null
      );
    },
    async getThread(guestId, id) {
      const t = s.threads.get(id);
      return t && t.guest_id === guestId ? t : null;
    },
    async createThread(guestId, title) {
      const t: Thread = {
        id: crypto.randomUUID(),
        guest_id: guestId,
        title,
        fal_conversation_id: null,
        created_at: now(),
        updated_at: now(),
      };
      s.threads.set(t.id, t);
      return t;
    },
    async updateThread(id, patch) {
      const t = s.threads.get(id);
      if (t) s.threads.set(id, { ...t, ...patch, updated_at: now() });
    },
    async deleteThread(guestId, id) {
      const t = s.threads.get(id);
      if (!t || t.guest_id !== guestId) return;
      s.threads.delete(id);
      for (const [k, m] of s.messages) if (m.thread_id === id) s.messages.delete(k);
      for (const [k, c] of s.creations) if (c.thread_id === id) s.creations.delete(k);
    },
    async listMessages(threadId) {
      return [...s.messages.values()]
        .filter((m) => m.thread_id === threadId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
    },
    async getMessage(guestId, id) {
      const m = s.messages.get(id);
      if (!m) return null;
      const t = s.threads.get(m.thread_id);
      return t && t.guest_id === guestId ? m : null;
    },
    async insertMessage(input) {
      // Guarantee strictly increasing timestamps for stable ordering.
      await new Promise((r) => setTimeout(r, 1));
      const m: Message = {
        id: crypto.randomUUID(),
        attachments: [],
        response_id: null,
        snapshot: null,
        created_at: now(),
        ...input,
      };
      s.messages.set(m.id, m);
      return m;
    },
    async updateMessage(id, patch) {
      const m = s.messages.get(id);
      if (m) s.messages.set(id, { ...m, ...patch });
    },
    async upsertCreations(rows) {
      for (const r of rows) {
        const key = `${r.guest_id}:${r.fal_artifact_id}`;
        const existing = s.creations.get(key);
        s.creations.set(key, {
          id: existing?.id ?? crypto.randomUUID(),
          created_at: existing?.created_at ?? now(),
          ...r,
        });
      }
    },
    async listCreations(guestId, limit = 120) {
      return [...s.creations.values()]
        .filter((c) => c.guest_id === guestId)
        .sort(byDateDesc)
        .slice(0, limit);
    },

    async deleteCreation(guestId, id) {
      for (const [k, c] of s.creations) {
        if (c.id === id && c.guest_id === guestId) {
          s.creations.delete(k);
          return c;
        }
      }
      return null;
    },

    async listSkills(ownerId) {
      // Older dev-server state may predate the skills map.
      s.skills ??= new Map();
      return [...s.skills.values()]
        .filter((k) => k.guest_id === ownerId)
        .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
        .map(stripOwner);
    },
    async createSkill(ownerId, input) {
      s.skills ??= new Map();
      const k = { id: crypto.randomUUID(), created_at: now(), guest_id: ownerId, ...input };
      s.skills.set(k.id, k);
      return stripOwner(k);
    },
    async updateSkill(ownerId, id, input) {
      s.skills ??= new Map();
      const k = s.skills.get(id);
      if (!k || k.guest_id !== ownerId) return null;
      const next = { ...k, ...input };
      s.skills.set(id, next);
      return stripOwner(next);
    },
    async deleteSkill(ownerId, id) {
      s.skills ??= new Map();
      const k = s.skills.get(id);
      if (k && k.guest_id === ownerId) s.skills.delete(id);
    },
    async setCreationUrl(ownerId, falArtifactId, url) {
      const key = `${ownerId}:${falArtifactId}`;
      const c = s.creations.get(key);
      if (c) s.creations.set(key, { ...c, url });
    },
    async claimGuestData(guestId, userId) {
      if (guestId === userId) return;
      s.skills ??= new Map();
      for (const t of s.threads.values()) if (t.guest_id === guestId) t.guest_id = userId;
      for (const [key, c] of s.creations) {
        if (c.guest_id !== guestId) continue;
        s.creations.delete(key);
        s.creations.set(`${userId}:${c.fal_artifact_id}`, { ...c, guest_id: userId });
      }
      for (const k of s.skills.values()) if (k.guest_id === guestId) k.guest_id = userId;
    },
  };
}

// ---------------------------------------------------------------------------

let repo: Repo | null = null;
let admin: SupabaseClient | null = null;

/** Service-role Supabase client (server only), or null in in-memory mode. */
export function adminClient(): SupabaseClient | null {
  if (admin) return admin;
  const { url, serviceKey } = supabaseEnv();
  if (!url || !serviceKey) return null;
  admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

export function db(): Repo {
  if (repo) return repo;
  const client = adminClient();
  if (client) {
    repo = supabaseRepo(client);
  } else {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "[prompt-to-pixel] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing: using in-memory store (data will not persist).",
      );
    }
    repo = memoryRepo();
  }
  return repo;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: string) {
  return UUID_RE.test(v);
}
