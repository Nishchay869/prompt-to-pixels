"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { useAccountChanged } from "@/components/StudioProvider";
import { AlertCircle, ChevronLeft, Eye, EyeOff, Info, Loader2, MailCheck } from "lucide-react";

type Mode = "login" | "signup" | "forgot";

interface Session {
  enabled: boolean;
  providers: { google: boolean; facebook: boolean };
  user: { email: string | null } | null;
}

/** Messages for ?error= codes set by /auth/confirm and /auth/oauth. */
const LINK_ERRORS: Record<string, string> = {
  link_expired: "That link has expired. Request a new one below.",
  link_invalid: "That link isn't valid anymore. Try again or request a new one.",
  other_browser: "Open the link in the same browser you signed up in, or simply log in below.",
  google_disabled: "Google sign-in isn't switched on yet. Use email and password for now.",
  facebook_disabled: "Facebook sign-in isn't switched on yet. Use email and password for now.",
  oauth: "Couldn't start social sign-in. Try again or use email.",
  not_configured: "Accounts aren't set up on this deployment.",
  provider: "Unknown sign-in provider.",
};

export function LoginView() {
  const params = useSearchParams();
  const router = useRouter();
  const accountChanged = useAccountChanged();
  const next = safeNext(params.get("next"));
  const initialMode = (["signup", "forgot"].includes(params.get("mode") ?? "") ? params.get("mode") : "login") as Mode;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => LINK_ERRORS[params.get("error") ?? ""] ?? null);
  const [sent, setSent] = useState<null | "confirm" | "reset">(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: Session) => !cancelled && setSession(d))
      .catch(() => !cancelled && setSession({ enabled: false, providers: { google: false, facebook: false }, user: null }));
    return () => {
      cancelled = true;
    };
  }, []);

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setSent(null);
    const q = new URLSearchParams(params.toString());
    q.delete("error");
    if (m === "login") q.delete("mode");
    else q.set("mode", m);
    router.replace(`/login${q.size ? `?${q}` : ""}`, { scroll: false });
  }

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "sign-in" : mode === "signup" ? "sign-up" : "reset";
      const res = await fetch(`/api/auth/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "forgot" ? { email } : { email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
      if (mode === "forgot") return setSent("reset");
      if (data.needsConfirmation) return setSent("confirm");
      // Ownership changed: reload session, history, gallery and skills.
      await accountChanged(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => {});
    setSession((s) => (s ? { ...s, user: null } : s));
    await accountChanged("/login");
    setBusy(false);
  }

  const title = mode === "login" ? "Log in" : mode === "signup" ? "Create account" : "Reset password";

  return (
    <div>
      <Link
        href="/"
        aria-label="Back to the home page"
        className="mb-8 grid size-11 place-items-center rounded-2xl border border-border bg-panel text-fg transition-colors hover:border-accent/60"
      >
        <ChevronLeft className="size-5" />
      </Link>

      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted">
        {mode === "forgot" ? (
          "Enter your email and we'll send you a link to choose a new password."
        ) : (
          <>
            By continuing, you agree to our{" "}
            <Link href="/terms" className="font-medium text-fg hover:underline">
              Terms of Use
            </Link>
            .
          </>
        )}
      </p>

      {error && (
        <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!session ? (
        <div className="mt-10 flex justify-center text-muted">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : !session.enabled ? (
        <NotConfigured next={next} />
      ) : session.user ? (
        <div className="mt-8 space-y-3">
          <p className="rounded-xl border border-border bg-panel p-4 text-sm">
            You&apos;re signed in as <strong>{session.user.email}</strong>.
          </p>
          <Link href={next} className="bg-aurora flex h-12 w-full items-center justify-center rounded-2xl font-medium text-accent-fg">
            Continue to the studio
          </Link>
          <button onClick={signOut} disabled={busy} className="h-12 w-full rounded-2xl border border-border text-sm hover:bg-panel">
            Sign out
          </button>
        </div>
      ) : sent ? (
        <div className="mt-8 rounded-2xl border border-border bg-panel p-6 text-center">
          <MailCheck className="mx-auto mb-3 size-8 text-accent" />
          <p className="font-medium">Check your inbox</p>
          <p className="mt-1 text-sm text-muted">
            {sent === "confirm"
              ? <>We sent a confirmation link to <strong className="text-fg">{email}</strong>. Open it in this browser to finish signing up.</>
              : <>If an account exists for <strong className="text-fg">{email}</strong>, a reset link is on its way.</>}
          </p>
          <button onClick={() => switchMode("login")} className="mt-4 text-sm text-accent hover:underline">
            Back to log in
          </button>
        </div>
      ) : (
        <>
          <form
            className="mt-8 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Field id="login-email" label="Email">
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className={inputCls}
              />
            </Field>

            {mode !== "forgot" && (
              <Field
                id="login-password"
                label="Password"
                aside={
                  mode === "login" ? (
                    <button type="button" onClick={() => switchMode("forgot")} className="text-xs text-muted hover:text-fg">
                      Forgot password?
                    </button>
                  ) : null
                }
                hint={mode === "signup" ? "At least 8 characters." : undefined}
              >
                <div className="relative">
                  <input
                    id="login-password"
                    aria-describedby={mode === "signup" ? "login-password-hint" : undefined}
                    type={showPw ? "text" : "password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                    minLength={8}
                    maxLength={72}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "login" ? "Your password" : "Create a password"}
                    className={clsx(inputCls, "pr-12")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-fg"
                  >
                    {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
            )}

            <button
              type="submit"
              disabled={busy}
              className="bg-aurora flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-medium text-accent-fg shadow-lg shadow-accent/20 transition-opacity disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {mode === "login" ? "Log in" : mode === "signup" ? "Create account" : "Send reset link"}
            </button>
          </form>

          {mode !== "forgot" && (
            <>
              <div className="my-7 flex items-center gap-3 text-xs text-muted">
                <span className="h-px flex-1 bg-border" /> Or <span className="h-px flex-1 bg-border" />
              </div>
              <div className="space-y-3">
                <OAuthButton provider="google" enabled={session.providers.google} next={next} onDisabled={setError} />
              </div>
            </>
          )}

          <p className="mt-7 text-center text-sm text-muted">
            {mode === "login" ? (
              <>New to Prompt to Pixel? <button onClick={() => switchMode("signup")} className="font-medium text-fg hover:underline">Create an account</button></>
            ) : (
              <>Already have an account? <button onClick={() => switchMode("login")} className="font-medium text-fg hover:underline">Log in</button></>
            )}
          </p>
        </>
      )}

      <p className="mt-8 text-xs text-muted">
        For more information, please see our{" "}
        <Link href="/privacy" className="font-medium text-fg hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}

const inputCls =
  "h-12 w-full rounded-2xl border border-border bg-panel px-4 text-[15px] outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/20";

/** Label + control. The label targets the input by id, so extra controls
 * (like "Forgot password?") sit outside it and keep their own names. */
function Field({
  id,
  label,
  aside,
  hint,
  children,
}: {
  id: string;
  label: string;
  aside?: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm text-muted">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

function OAuthButton({
  provider,
  enabled,
  next,
  onDisabled,
}: {
  provider: "google" | "facebook";
  enabled: boolean;
  next: string;
  onDisabled: (msg: string) => void;
}) {
  const label = provider === "google" ? "Continue with Google" : "Continue with Facebook";
  const cls =
    "flex h-12 w-full items-center justify-center gap-3 rounded-2xl border border-border bg-panel text-[15px] transition-colors hover:border-accent/50";
  const icon = provider === "google" ? <GoogleIcon /> : <FacebookIcon />;
  if (!enabled) {
    return (
      <button
        type="button"
        onClick={() => onDisabled(LINK_ERRORS[`${provider}_disabled`])}
        className={clsx(cls, "opacity-70")}
        aria-describedby={`${provider}-off`}
      >
        {icon}
        {label}
        <span id={`${provider}-off`} className="sr-only">(not available yet)</span>
      </button>
    );
  }
  return (
    <a href={`/auth/oauth?provider=${provider}&next=${encodeURIComponent(next)}`} className={cls}>
      {icon}
      {label}
    </a>
  );
}

function NotConfigured({ next }: { next: string }) {
  return (
    <div className="mt-8 space-y-4 text-sm">
      <div className="flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/10 p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-accent" />
        <p>
          Accounts aren&apos;t set up on this deployment yet, so you&apos;re using a guest session.
          Your chats, creations and skills are still saved in this browser.
        </p>
      </div>
      <Link href={next} className="bg-aurora flex h-12 w-full items-center justify-center rounded-2xl font-medium text-accent-fg">
        Continue as guest
      </Link>
    </div>
  );
}

function safeNext(n: string | null) {
  if (!n || !n.startsWith("/") || n.startsWith("//") || n.startsWith("/\\") || n.startsWith("/login")) return "/";
  return n;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4.01-3.1z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path fill="#fff" d="M15.12 15.47l.53-3.47h-3.33V9.75c0-.95.47-1.87 1.96-1.87h1.51V4.93s-1.37-.23-2.68-.23c-2.74 0-4.53 1.66-4.53 4.66V12H5.53v3.47h3.05V24a12.1 12.1 0 0 0 3.74 0v-8.53h2.8z" />
    </svg>
  );
}
