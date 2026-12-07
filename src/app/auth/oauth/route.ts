import { NextResponse } from "next/server";
import { authClient, authProviders } from "@/lib/auth";
import { safeNext } from "@/lib/auth-claim";

const PROVIDERS = ["google", "facebook"] as const;
type Provider = (typeof PROVIDERS)[number];

/**
 * GET /auth/oauth?provider=google&next=/
 * Starts Google/Facebook sign-in. Checks the provider is switched on in
 * Supabase first, so a disabled provider shows a clear message on /login
 * instead of a raw JSON error from Supabase.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const provider = url.searchParams.get("provider") as Provider | null;
  const next = safeNext(url.searchParams.get("next"));
  const back = (error: string) =>
    NextResponse.redirect(new URL(`/login?error=${error}&next=${encodeURIComponent(next)}`, url.origin));

  if (!provider || !PROVIDERS.includes(provider)) return back("provider");
  const sb = await authClient();
  if (!sb) return back("not_configured");
  if (!(await authProviders())[provider]) return back(`${provider}_disabled`);

  const { data, error } = await sb.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${url.origin}/auth/confirm?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data.url) return back("oauth");
  return NextResponse.redirect(data.url);
}
