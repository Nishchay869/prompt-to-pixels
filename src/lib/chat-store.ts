"use client";

import { useSyncExternalStore } from "react";
import {
  isSettled,
  statusFromSnapshot,
  type AgentAnswer,
  type AgentSnapshot,
  type Attachment,
  type Message,
  type MessageStatus,
  type StreamEvent,
} from "./types";
import type { ComposeOptions } from "./presets";

/**
 * Client-side chat store. Lives at module scope so an in-flight stream keeps
 * running across client navigations (e.g. "/" → "/c/:id" after the first
 * message creates the thread).
 */

export const DRAFT = "__draft__";

interface ThreadState {
  messages: Message[];
  loaded: boolean;
  loading: boolean;
  error: string | null;
  title?: string;
}

interface State {
  threads: Record<string, ThreadState>;
  /** messageId → active SSE connection */
  live: Record<string, AbortController>;
  /** Bumped whenever thread list / creations may have changed. */
  revision: number;
}

let state: State = { threads: {}, live: {}, revision: 0 };
const listeners = new Set<() => void>();

function set(updater: (s: State) => State) {
  state = updater(state);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const emptyThread: ThreadState = {
  messages: [],
  loaded: false,
  loading: false,
  error: null,
};

export function useThread(threadId: string): ThreadState {
  return useSyncExternalStore(
    subscribe,
    () => state.threads[threadId] ?? emptyThread,
    () => emptyThread,
  );
}

export function useLive(): Record<string, AbortController> {
  return useSyncExternalStore(subscribe, () => state.live, () => state.live);
}

export function useRevision(): number {
  return useSyncExternalStore(subscribe, () => state.revision, () => 0);
}

function patchThread(threadId: string, fn: (t: ThreadState) => ThreadState) {
  set((s) => ({
    ...s,
    threads: { ...s.threads, [threadId]: fn(s.threads[threadId] ?? emptyThread) },
  }));
}

function patchMessage(
  threadId: string,
  messageId: string,
  fn: (m: Message) => Message,
) {
  patchThread(threadId, (t) => ({
    ...t,
    messages: t.messages.map((m) => (m.id === messageId ? fn(m) : m)),
  }));
}

function setLive(messageId: string, ctrl: AbortController | null) {
  set((s) => {
    const live = { ...s.live };
    if (ctrl) live[messageId] = ctrl;
    else delete live[messageId];
    return { ...s, live };
  });
}

export function bumpRevision() {
  set((s) => ({ ...s, revision: s.revision + 1 }));
}

/** Drop cached chats (e.g. after sign-in/out changes who owns them). */
export function resetChats() {
  for (const ctrl of Object.values(state.live)) ctrl.abort();
  set((s) => ({ ...s, threads: {}, live: {} }));
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export async function loadThread(threadId: string, { force = false } = {}) {
  const current = state.threads[threadId];
  if (!force && (current?.loaded || current?.loading)) return;
  patchThread(threadId, (t) => ({ ...t, loading: true, error: null }));
  try {
    const res = await fetch(`/api/threads/${threadId}`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Could not load chat");
    const messages = data.messages as Message[];
    patchThread(threadId, (t) => ({
      ...t,
      messages,
      title: data.thread.title,
      loaded: true,
      loading: false,
    }));
    // Re-attach to any run that was still going when the page was left.
    for (const m of messages) {
      if (
        m.role === "assistant" &&
        m.response_id &&
        !isSettled(m.status) &&
        m.status !== "waiting_for_input" &&
        !state.live[m.id]
      ) {
        void resume(threadId, m.id);
      }
    }
  } catch (e) {
    patchThread(threadId, (t) => ({
      ...t,
      loading: false,
      error: (e as Error).message,
    }));
  }
}

// ---------------------------------------------------------------------------
// SSE consumption
// ---------------------------------------------------------------------------

async function consume(
  res: Response,
  onEvent: (ev: StreamEvent) => void,
): Promise<void> {
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let idx: number;
    while ((idx = buf.indexOf("\n\n")) !== -1) {
      const chunk = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      for (const line of chunk.split("\n")) {
        if (line.startsWith("data: ")) {
          try {
            onEvent(JSON.parse(line.slice(6)) as StreamEvent);
          } catch {
            /* ignore malformed frame */
          }
        }
      }
    }
  }
}

function applySnapshot(threadId: string, messageId: string, snap: AgentSnapshot) {
  patchMessage(threadId, messageId, (m) => {
    // Snapshots are complete: replace, but never go backwards.
    if (m.snapshot && m.snapshot.id === snap.id && m.snapshot.sequence_number > snap.sequence_number) {
      return m;
    }
    return { ...m, snapshot: snap, response_id: snap.id, status: statusFromSnapshot(snap) };
  });
}

function setStatus(threadId: string, messageId: string, status: MessageStatus, error?: string) {
  patchMessage(threadId, messageId, (m) => ({
    ...m,
    status,
    ...(error ? { text: error } : {}),
  }));
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * Send a prompt. With threadId === null a new thread is created; the
 * `onThread` callback fires as soon as the server assigns its id.
 */
export async function send(
  threadId: string | null,
  text: string,
  attachments: Attachment[],
  onThread?: (id: string) => void,
  options?: ComposeOptions,
) {
  const key = threadId ?? DRAFT;
  const now = new Date().toISOString();
  const tmpUser: Message = {
    id: `tmp-user-${Date.now()}`,
    thread_id: key,
    role: "user",
    text,
    attachments,
    response_id: null,
    status: "completed",
    snapshot: null,
    created_at: now,
  };
  const tmpAssistant: Message = {
    ...tmpUser,
    id: `tmp-asst-${Date.now()}`,
    role: "assistant",
    text: "",
    attachments: [],
    status: "queued",
  };
  patchThread(key, (t) => ({
    ...t,
    loaded: true,
    messages: [...(threadId ? t.messages : []), tmpUser, tmpAssistant],
  }));

  const ctrl = new AbortController();
  let realThread = key;
  let assistantId = tmpAssistant.id;
  setLive(assistantId, ctrl);

  try {
    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId, text, attachments, options }),
      signal: ctrl.signal,
    });
    await consume(res, (ev) => {
      if (ev.type === "meta") {
        const prev = state.threads[key] ?? emptyThread;
        const msgs = prev.messages.map((m) =>
          m.id === tmpUser.id
            ? ev.userMessage!
            : m.id === tmpAssistant.id
              ? ev.assistantMessage
              : m,
        );
        realThread = ev.threadId;
        setLive(assistantId, null);
        assistantId = ev.assistantMessage.id;
        setLive(assistantId, ctrl);
        set((s) => {
          const threads = { ...s.threads };
          if (key === DRAFT) delete threads[DRAFT];
          threads[realThread] = {
            ...prev,
            title: prev.title ?? ev.title,
            messages: msgs,
            loaded: true,
            loading: false,
          };
          return { ...s, threads };
        });
        if (!threadId) {
          bumpRevision();
          onThread?.(realThread);
        }
      } else if (ev.type === "snapshot") {
        applySnapshot(realThread, assistantId, ev.snapshot);
      } else if (ev.type === "done") {
        if (ev.snapshot) applySnapshot(realThread, assistantId, ev.snapshot);
        else setStatus(realThread, assistantId, ev.status);
      } else if (ev.type === "error") {
        markError(realThread, assistantId, ev.message);
      }
    });
  } catch (e) {
    if ((e as Error).name !== "AbortError") {
      markError(realThread, assistantId, (e as Error).message);
    }
  } finally {
    setLive(assistantId, null);
    bumpRevision();
  }
}

function markError(threadId: string, messageId: string, message: string) {
  patchMessage(threadId, messageId, (m) => ({
    ...m,
    // A response that exists can still be resumed; don't mark it failed.
    status: m.response_id && !isSettled(m.status) ? m.status : "failed",
    text: message,
  }));
}

/** Re-attach to a response by assistant message id. */
export async function resume(threadId: string, messageId: string) {
  if (state.live[messageId]) return;
  const ctrl = new AbortController();
  setLive(messageId, ctrl);
  patchMessage(threadId, messageId, (m) => ({ ...m, text: "" }));
  try {
    const res = await fetch(
      `/api/agent/resume?messageId=${encodeURIComponent(messageId)}`,
      { signal: ctrl.signal, cache: "no-store" },
    );
    await consume(res, (ev) => {
      if (ev.type === "snapshot") applySnapshot(threadId, messageId, ev.snapshot);
      else if (ev.type === "done" && ev.snapshot)
        applySnapshot(threadId, messageId, ev.snapshot);
      else if (ev.type === "error") markError(threadId, messageId, ev.message);
    });
  } catch (e) {
    if ((e as Error).name !== "AbortError") {
      markError(threadId, messageId, (e as Error).message);
    }
  } finally {
    setLive(messageId, null);
    bumpRevision();
  }
}

export async function answer(
  threadId: string,
  messageId: string,
  inputRequestId: string,
  /** null replays the answer the server saved (pending_submission recovery). */
  value: AgentAnswer | null,
) {
  const res = await fetch("/api/agent/answer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      value ? { messageId, inputRequestId, answer: value } : { messageId, inputRequestId, retry: true },
    ),
  });
  const data = await res.json().catch(() => ({}));
  // On a stale question the server returns the current state: show it.
  if (data.snapshot) applySnapshot(threadId, messageId, data.snapshot);
  if (!res.ok) throw new Error(data.error ?? "Could not send your answer");
  // Watch the turn that the answer started.
  void resume(threadId, messageId);
}

export interface PlanActionInput {
  planId: string;
  action: "save" | "run" | "approve" | "reject";
  expected_revision: number;
  title?: string;
  steps?: Array<{
    id?: string;
    label: string;
    endpoint_id?: string | null;
    model_pinned: boolean;
    requires_approval: boolean;
  }>;
  inputRequestId?: string;
}

export class PlanConflictError extends Error {}

/**
 * Save / run / approve / reject an editable plan. Running streams the
 * resulting response, which may continue this message or start a new one.
 */
export async function planAction(threadId: string, messageId: string, input: PlanActionInput) {
  const res = await fetch("/api/agent/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messageId, ...input }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 409 && data.conflict) {
    if (data.plan) {
      patchMessage(threadId, messageId, (m) =>
        m.snapshot
          ? {
              ...m,
              snapshot: {
                ...m.snapshot,
                output: m.snapshot.output.map((item) =>
                  item.type === "message"
                    ? { ...item, content: item.content.map((c) => (c.type === "fal.block" && c.id === data.plan.id ? data.plan : c)) }
                    : item,
                ),
              },
            }
          : m,
      );
    }
    throw new PlanConflictError(data.error ?? "The plan changed. Reloaded the latest version.");
  }
  if (!res.ok) throw new Error(data.error ?? "Couldn't update the plan.");

  if (input.action === "save") {
    if (data.snapshot) applySnapshot(threadId, messageId, data.snapshot);
    return;
  }
  if (data.message) {
    // A new response from the plan: add it as a new assistant message.
    patchThread(threadId, (t) => ({ ...t, messages: [...t.messages, data.message as Message] }));
  } else if (data.snapshot) {
    applySnapshot(threadId, data.messageId, data.snapshot);
  }
  void resume(threadId, data.messageId);
}

export async function cancel(threadId: string, messageId: string) {
  const res = await fetch("/api/agent/cancel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messageId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Could not stop the run");
  if (data.snapshot) applySnapshot(threadId, messageId, data.snapshot);
  else setStatus(threadId, messageId, "cancelled");
  // If the stream was not attached (e.g. waiting for input), stop here.
  if (!state.live[messageId] && data.snapshot && !isSettled(statusFromSnapshot(data.snapshot))) {
    void resume(threadId, messageId);
  }
}

export function forgetThread(threadId: string) {
  set((s) => {
    const threads = { ...s.threads };
    delete threads[threadId];
    return { ...s, threads, revision: s.revision + 1 };
  });
}
