import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const GUEST_COOKIE = "gs_guest";
const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Runs before every route:
 * 1. Zero-friction guest sessions: every visitor gets an opaque, httpOnly
 *    guest id on first request (forwarded on the current request too).
 * 2. When login is configured, refreshes the Supabase auth session cookies,
 *    as @supabase/ssr requires.
 */
export async function proxy(request: NextRequest) {
  let guestId = request.cookies.get(GUEST_COOKIE)?.value;
  const newGuest = !guestId;
  if (!guestId) {
    guestId = crypto.randomUUID();
    request.cookies.set(GUEST_COOKIE, guestId);
  }

  let response = NextResponse.next({ request });

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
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
    // Validates and, when needed, refreshes the session; result unused here.
    await supabase.auth.getUser().catch(() => null);
  }

  if (newGuest) {
    response.cookies.set(GUEST_COOKIE, guestId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ONE_YEAR,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
