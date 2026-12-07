/**
 * Read Supabase settings from the environment, forgiving two common
 * copy-paste mistakes:
 *  - the URL copied with a path (e.g. ".../rest/v1/") instead of the bare
 *    project URL;
 *  - the public (anon/publishable) and private (service_role/secret) keys
 *    pasted into each other's variables.
 *
 * Keys are classified by their prefix (sb_publishable_ / sb_secret_) or,
 * for legacy JWT keys, by the `role` claim. Safe for Edge/proxy (no Node APIs).
 */

export interface SupabaseEnv {
  url: string | null;
  /** Public key: anon / publishable. */
  anonKey: string | null;
  /** Private key: service_role / secret. Server only. */
  serviceKey: string | null;
}

type KeyKind = "public" | "private" | "unknown";

function keyKind(key: string | undefined): KeyKind {
  if (!key) return "unknown";
  if (key.startsWith("sb_publishable_")) return "public";
  if (key.startsWith("sb_secret_")) return "private";
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const json = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
      const role = (JSON.parse(json) as { role?: string }).role;
      if (role === "anon") return "public";
      if (role === "service_role") return "private";
    } catch {
      /* not a JWT */
    }
  }
  return "unknown";
}

export function normalizeSupabaseUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.origin; // drops /rest/v1/, /auth/v1, trailing slashes, etc.
  } catch {
    return null;
  }
}

let warned = false;

export function supabaseEnv(): SupabaseEnv {
  const e = process.env;
  const url = normalizeSupabaseUrl(e.SUPABASE_URL ?? e.NEXT_PUBLIC_SUPABASE_URL);
  const anonRaw =
    e.SUPABASE_ANON_KEY ??
    e.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    e.SUPABASE_PUBLISHABLE_KEY ??
    e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceRaw = e.SUPABASE_SERVICE_ROLE_KEY ?? e.SUPABASE_SECRET_KEY;

  let anonKey = anonRaw?.trim() || null;
  let serviceKey = serviceRaw?.trim() || null;
  if (keyKind(anonKey ?? undefined) === "private" && keyKind(serviceKey ?? undefined) === "public") {
    [anonKey, serviceKey] = [serviceKey, anonKey];
    if (!warned) {
      warned = true;
      console.warn("[supabase] SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY look swapped; using them the right way round.");
    }
  }
  // Never use a private key as the public one, even if only one is set.
  if (keyKind(anonKey ?? undefined) === "private") anonKey = null;
  if (keyKind(serviceKey ?? undefined) === "public") serviceKey = null;

  return { url, anonKey, serviceKey };
}
