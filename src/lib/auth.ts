import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { HttpError, requireGuest } from "./guest";
import { supabaseEnv } from "./supabase-env";

/**
 * Optional login via Supabase Auth (email + password).
 *
 * Without auth configured, everyone is a guest (httpOnly cookie). With it,
 * a signed-in user's id becomes the owner of their threads, creations and
 * skills, and their guest data is claimed on first sign-in.
 */

export function authConfig() {
  const { url, anonKey } = supabaseEnv();
  return url && anonKey ? { url, key: anonKey } : null;
}

export function authEnabled() {
  return authConfig() !== null;
}

/** Supabase client bound to the request's auth cookies (route handlers). */
export async function authClient() {
  const cfg = authConfig();
  if (!cfg) return null;
  const store = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          // Called from a context that can't set cookies; proxy.ts refreshes.
        }
      },
    },
  });
}

export interface AuthProviders {
  google: boolean;
  facebook: boolean;
}

let providerCache: { at: number; value: AuthProviders } | null = null;

/** Which OAuth providers are switched on in the Supabase project (cached 30 s). */
export async function authProviders(): Promise<AuthProviders> {
  const cfg = authConfig();
  const none = { google: false, facebook: false };
  if (!cfg) return none;
  if (providerCache && Date.now() - providerCache.at < 30 * 1000) return providerCache.value;
  try {
    const r = await fetch(`${cfg.url}/auth/v1/settings`, { headers: { apikey: cfg.key } });
    const s = (await r.json()) as { external?: Record<string, boolean> };
    const value = { google: Boolean(s.external?.google), facebook: Boolean(s.external?.facebook) };
    providerCache = { at: Date.now(), value };
    return value;
  } catch {
    return none;
  }
}

export interface SessionUser {
  id: string;
  email: string | null;
}

/** The signed-in user, verified with Supabase (not just decoded). */
export async function currentUser(): Promise<SessionUser | null> {
  const sb = await authClient();
  if (!sb) return null;
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

/**
 * Who owns the data in this request: the signed-in user if any, otherwise
 * the guest session.
 */
export async function requireOwner(): Promise<string> {
  const user = await currentUser();
  if (user) return user.id;
  return requireGuest();
}

/** Message the client recognises to send the visitor to the login page. */
export const LOGIN_REQUIRED = "Please log in to use this.";

/**
 * For anything that creates or edits media: requires a signed-in user.
 * When login isn't configured at all, falls back to the guest owner so the
 * app stays usable instead of locking everyone out.
 */
export async function requireUser(): Promise<string> {
  if (!authEnabled()) return requireOwner();
  const user = await currentUser();
  if (!user) throw new HttpError(401, LOGIN_REQUIRED);
  return user.id;
}
