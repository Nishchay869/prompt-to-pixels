import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/supabase-env";

export const GUEST_COOKIE = "gs_guest";
const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Runs before every route:
 * 1. Zero-friction guest sessions: every visitor gets an opaque, httpOnly
 *    guest id on first request (forwarded on the current request too).
 * 2. When login is configured, refreshes the Supabase auth session cookies,
 *    as @supabase/ssr requires.
 * 3. When login is configured, the tool pages need a signed-in user:
 *    visitors are sent to /login and come back after signing in.
 */
const PROTECTED = ["/enhance", "/animate", "/3d", "/retouch", "/extend", "/collage"];
const isProtected = (path: string) => PROTECTED.some((p) => path === p || path.startsWith(`${p}/`));

export async function proxy(request: NextRequest) {
  let guestId = request.cookies.get(GUEST_COOKIE)?.value;
  const newGuest = !guestId;
  if (!guestId) {
    guestId = crypto.randomUUID();
    request.cookies.set(GUEST_COOKIE, guestId);
  }

  let response = NextResponse.next({ request });

  const { url, anonKey: key } = supabaseEnv();
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          for (const c of list) request.cookies.set(c.name, c.value);
          response = NextResponse.next({ request });
          for (const c of list) response.cookies.set(c.name, c.value, c.options);
          for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
        },
      },
    });
    // Validates and, when needed, refreshes the session.
    const result = await supabase.auth.getUser().catch(() => null);
    const signedIn = Boolean(result?.data.user);
    if (!signedIn && isProtected(request.nextUrl.pathname)) {
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
      const redirect = NextResponse.redirect(login);
      // Keep any refreshed auth cookies and the new guest id on the redirect.
      for (const c of response.cookies.getAll()) redirect.cookies.set(c);
      if (newGuest) redirect.cookies.set(GUEST_COOKIE, guestId, guestCookieOptions());
      return redirect;
    }
  }

  if (newGuest) response.cookies.set(GUEST_COOKIE, guestId, guestCookieOptions());
  return response;
}

function guestCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR,
  };
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
