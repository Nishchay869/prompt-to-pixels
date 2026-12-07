import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { authClient } from "@/lib/auth";
import { claimGuest, safeNext } from "@/lib/auth-claim";

const OTP_TYPES: EmailOtpType[] = ["signup", "email", "invite", "magiclink", "recovery", "email_change"];

/**
 * GET /auth/confirm: landing point for email confirmation, password-reset
 * and OAuth links. Supports both token-hash links and PKCE `code` links,
 * then continues to `next` (same-site only) or back to /login with a reason.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  const fail = (error: string) => NextResponse.redirect(new URL(`/login?error=${error}`, url.origin));

  // Supabase forwards provider/link errors as query params.
  const upstream = url.searchParams.get("error_code") ?? url.searchParams.get("error");
  if (upstream) return fail(upstream === "otp_expired" ? "link_expired" : "link_invalid");

  const sb = await authClient();
  if (!sb) return fail("not_configured");

  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");

  let userId: string | null = null;
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { data, error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return fail(error.code === "otp_expired" ? "link_expired" : "link_invalid");
    userId = data.user?.id ?? null;
  } else if (code) {
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    // A missing PKCE verifier means the link was opened in another browser.
    if (error) return fail(/verifier/i.test(error.message) ? "other_browser" : "link_invalid");
    userId = data.user?.id ?? null;
  } else {
    return fail("link_invalid");
  }

  if (!userId) return fail("link_invalid");
  await claimGuest(userId);
  return NextResponse.redirect(new URL(next, url.origin));
}
