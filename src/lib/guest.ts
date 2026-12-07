import "server-only";

import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";

const GUEST_COOKIE = "gs_guest";
const GUEST_RE = /^[0-9a-f-]{36}$/i;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The guest id set by src/proxy.ts. */
export async function requireGuest(): Promise<string> {
  const id = (await cookies()).get(GUEST_COOKIE)?.value;
  if (!id || !GUEST_RE.test(id)) {
    throw new HttpError(401, "Missing guest session. Reload the page.");
  }
  return id;
}

export function jsonError(err: unknown) {
  // Let Next.js internal control-flow errors (prerender bail-outs) through.
  unstable_rethrow(err);
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  const status =
    typeof err === "object" && err && "status" in err && typeof err.status === "number"
      ? err.status
      : 500;
  const message = err instanceof Error ? err.message : "Unexpected error";
  console.error("[api]", err);
  return Response.json(
    { error: friendlyError(message, status) },
    { status: status >= 400 && status < 600 ? status : 500 },
  );
}

export function friendlyError(message: string, status?: number) {
  if (status === 401 || status === 403) {
    // fal's own reason (missing AGENT preset, exhausted balance…) is the
    // actionable part, so surface it.
    const reason = message && !/^Request failed/i.test(message) ? ` fal says: "${message}"` : "";
    return `The fal API key was rejected.${reason} Check FAL_KEY has the AGENT permission preset and the account has credit.`;
  }
  if (status === 429) return "fal is rate-limiting requests right now. Try again in a moment.";
  if (/FAL_KEY is not configured/.test(message)) return message;
  return message || "Something went wrong.";
}
