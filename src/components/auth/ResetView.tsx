"use client";

import { useState } from "react";
import Link from "next/link";
import { useAccountChanged } from "@/components/StudioProvider";
import { AlertCircle, CheckCircle2, ChevronLeft, Eye, EyeOff, Loader2 } from "lucide-react";

/** Choose a new password after following a reset link. */
export function ResetView() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const accountChanged = useAccountChanged();

  async function submit() {
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/update-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't update the password.");
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input =
    "h-12 w-full rounded-2xl border border-border bg-panel px-4 pr-12 text-[15px] outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20";

  return (
    <div>
      <Link href="/login" aria-label="Back to log in" className="mb-8 grid size-11 place-items-center rounded-2xl border border-border bg-panel hover:border-accent/60">
        <ChevronLeft className="size-5" />
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-sm text-muted">Use at least 8 characters.</p>

      {done ? (
        <div className="mt-8 rounded-2xl border border-border bg-panel p-6 text-center">
          <CheckCircle2 className="mx-auto mb-3 size-8 text-ok" />
          <p className="font-medium">Password updated</p>
          <p className="mt-1 text-sm text-muted">You&apos;re signed in with your new password.</p>
          <button
            onClick={() => void accountChanged("/")}
            className="bg-aurora mt-5 h-11 w-full rounded-2xl font-medium text-accent-fg"
          >
            Go to the studio
          </button>
        </div>
      ) : (
        <form
          className="mt-8 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-danger">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>
                {error}{" "}
                {/expired/i.test(error) && (
                  <Link href="/login?mode=forgot" className="underline">
                    Request a new link
                  </Link>
                )}
              </span>
            </div>
          )}
          {[
            { label: "New password", value: password, set: setPassword },
            { label: "Confirm new password", value: confirm, set: setConfirm },
          ].map((f) => (
            <label key={f.label} className="block">
              <span className="mb-2 block text-sm text-muted">{f.label}</span>
              <div className="relative">
                <input
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className={input}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? "Hide passwords" : "Show passwords"}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-fg"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>
          ))}
          <button
            type="submit"
            disabled={busy}
            className="bg-aurora flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-medium text-accent-fg disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            Update password
          </button>
        </form>
      )}
    </div>
  );
}
