"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, Images, Loader2, LogIn, Menu, Sparkles } from "lucide-react";
import { useStudio } from "@/components/StudioProvider";
import {
  DRAFT,
  answer,
  cancel,
  loadThread,
  planAction,
  send,
  useLive,
  useThread,
} from "@/lib/chat-store";
import { isSettled, type AgentAnswer, type Attachment, type Message } from "@/lib/types";
import { MessageBubble } from "./MessageBubble";
import { PromptComposer, type ComposerHandle } from "./PromptComposer";
import { IdeaGallery, QuickStarts, type Idea } from "./IdeaGallery";
import { CreditsBadge } from "./CreditsBadge";
import { sanitizeOptions, type ComposeOptions } from "@/lib/presets";
import clsx from "clsx";

export function ChatWindow({ threadId }: { threadId: string | null }) {
  const router = useRouter();
  const key = threadId ?? DRAFT;
  const thread = useThread(key);
  const live = useLive();
  const {
    reuse,
    setDrawerOpen,
    setSidebarOpen,
    attachments: staged,
    setAttachments,
    registerSkillRunner,
    openSkillEditor,
    auth,
  } = useStudio();
  const [skillHint, setSkillHint] = useState<string | null>(null);
  const composer = useRef<ComposerHandle>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [stopError, setStopError] = useState<string | null>(null);

  useEffect(() => {
    if (threadId) void loadThread(threadId);
  }, [threadId]);

  const messages = thread.messages;
  const active = [...messages]
    .reverse()
    .find(
      (m) =>
        m.role === "assistant" &&
        !isSettled(m.status) &&
        m.status !== "waiting_for_input" &&
        (Boolean(live[m.id]) || Boolean(m.response_id)),
    );
  const waiting = messages.some((m) => m.role === "assistant" && m.status === "waiting_for_input");
  const busy = Boolean(active);
  const canStop = Boolean(active && !active.id.startsWith("tmp-"));

  // Stick to the bottom while new content streams in, unless the user scrolled up.
  const lastSig = messages.length
    ? `${messages.length}:${messages[messages.length - 1].snapshot?.sequence_number ?? 0}:${messages[messages.length - 1].status}`
    : "";
  // Only a conversation follows new content. The landing page (no messages)
  // always opens at the top instead of jumping to the end of the gallery.
  const hasMessages = messages.length > 0;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (!hasMessages) {
      el.scrollTop = 0;
      return;
    }
    if (atBottom) el.scrollTop = el.scrollHeight;
  }, [lastSig, atBottom, hasMessages]);

  // Images, videos and 3D previews finish loading after the message renders
  // and make it taller. Keep following the newest content while the user is
  // at the bottom (they can still scroll up to read; that pauses following).
  const content = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(atBottom);
  useEffect(() => {
    atBottomRef.current = atBottom;
  }, [atBottom]);
  useEffect(() => {
    const el = scroller.current;
    const inner = content.current;
    if (!el || !inner || !hasMessages || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (atBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [hasMessages]);

  // If the agent is waiting on a free-text-capable question, a typed reply
  // answers it instead of starting a competing run in the same conversation.
  const waitingMsg = [...messages]
    .reverse()
    .find((m) => m.role === "assistant" && m.status === "waiting_for_input");
  const textAnswerable = waitingMsg?.snapshot?.pending_inputs.find(
    (p) => p.kind === "clarification" && p.questions.every((q) => q.allow_text),
  );

  const onSubmit = useCallback(
    (text: string, attachments: Attachment[], options?: ComposeOptions) => {
      setStopError(null);
      setSkillHint(null);
      setAtBottom(true);
      if (threadId && waitingMsg && textAnswerable?.kind === "clarification" && text && !attachments.length) {
        void answer(threadId, waitingMsg.id, textAnswerable.id, {
          kind: "answers",
          answers: textAnswerable.questions.map((q) => ({
            question_id: q.id,
            selected_option_ids: [],
            text,
          })),
        }).catch((e) => setStopError((e as Error).message));
        return;
      }
      void send(
        threadId,
        text,
        attachments,
        (id) => router.replace(`/c/${id}`, { scroll: false }),
        options,
      );
    },
    [threadId, router, waitingMsg, textAnswerable],
  );

  const onStop = useCallback(async () => {
    if (!active || !threadId) return;
    try {
      await cancel(threadId, active.id);
    } catch (e) {
      setStopError((e as Error).message);
    }
  }, [active, threadId]);

  const onAnswer = useCallback(
    (messageId: string) => (inputRequestId: string, value: AgentAnswer | null) =>
      answer(threadId ?? DRAFT, messageId, inputRequestId, value),
    [threadId],
  );

  const onReuse = useCallback(
    (a: Attachment, prompt?: string) => {
      reuse(a);
      if (prompt) composer.current?.setText(prompt);
    },
    [reuse],
  );

  const retryFor = (m: Message, i: number) => {
    const prev = messages
      .slice(0, i)
      .reverse()
      .find((x) => x.role === "user");
    if (!prev || busy) return undefined;
    return () => onSubmit(prev.text, prev.attachments);
  };

  const empty = !threadId && messages.length === 0;

  // One-click skills: run now, or ask for media first when the skill needs it.
  useEffect(() => {
    registerSkillRunner((skill) => {
      const options = sanitizeOptions(skill.options);
      if (skill.needs_media && staged.length === 0) {
        composer.current?.setText(skill.prompt);
        composer.current?.setOptions(options);
        composer.current?.openFilePicker();
        setSkillHint(`Add an image or video, then send to run “${skill.name}”.`);
        return;
      }
      setSkillHint(null);
      onSubmit(skill.prompt, staged, options);
      setAttachments(() => []);
    });
  }, [registerSkillRunner, staged, onSubmit, setAttachments]);

  const onSaveSkill = useCallback(
    (m: Message) =>
      openSkillEditor({
        name: m.text.slice(0, 40),
        prompt: m.text,
        needs_media: m.attachments.length > 0,
      }),
    [openSkillEditor],
  );

  const pickIdea = (idea: Idea) => {
    composer.current?.setText(idea.prompt);
    composer.current?.setOptions({
      intent: idea.options?.intent ?? "auto",
      styleId: idea.options?.styleId ?? null,
    });
    scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
    if (idea.needsMedia) composer.current?.openFilePicker();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header
        className={clsx(
          "z-10 flex h-14 shrink-0 items-center gap-2 px-3 md:px-5",
          empty ? "absolute inset-x-0 top-0" : "border-b border-border",
        )}
      >
        <button
          onClick={() => setSidebarOpen(true)}
          className="rounded-md p-1.5 text-muted hover:bg-panel-2 md:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">
          {threadId ? thread.title ?? "" : ""}
        </h1>
        <CreditsBadge threadId={threadId} />
        <button
          onClick={() => setDrawerOpen(true)}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-muted hover:bg-panel-2 hover:text-fg"
        >
          <Images className="size-4" />
          <span className="hidden sm:inline">My creations</span>
        </button>
        {auth.loaded && !auth.user && (
          <Link
            href={`/login?next=${encodeURIComponent(threadId ? `/c/${threadId}` : "/")}`}
            className="bg-aurora flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-accent-fg"
          >
            <LogIn className="size-4" />
            Sign in
          </Link>
        )}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
        }}
        className="relative min-h-0 flex-1 overflow-y-auto"
      >
        {empty ? (
          <div className="relative min-h-full">
            {/* Ambient backdrop: dot grid + aurora glow behind the hero. */}
            <div aria-hidden className="canvas-grid pointer-events-none absolute inset-x-0 top-0 h-[560px]" />
            <div aria-hidden className="aurora pointer-events-none absolute inset-x-0 top-10 mx-auto h-[380px] max-w-4xl" />

            <div className="relative mx-auto max-w-6xl px-4 pt-20 pb-16 sm:pt-28">
              <div className="mx-auto max-w-3xl text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-panel/60 px-3 py-1 text-xs text-muted backdrop-blur">
                  <Sparkles className="size-3 text-accent" />
                  Your AI creative director, powered by fal
                </span>
                <h2 className="mt-5 text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
                  Say it once. <span className="text-aurora">Get visuals that ship.</span>
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-[15px] text-muted text-pretty">
                  Describe a product shot, ad or short video, or drop in a photo to edit.
                  The agent picks the models, asks when it needs to, and delivers.
                </p>
              </div>

              <div className="mx-auto mt-9 max-w-3xl">
                <PromptComposer
                  ref={composer}
                  variant="hero"
                  onSubmit={onSubmit}
                  busy={busy}
                  canStop={false}
                  autoFocus
                  placeholder="A product video for my candle brand, cosy autumn mood…"
                />
                {skillHint && <p className="mt-3 text-center text-xs text-accent">{skillHint}</p>}
                <QuickStarts onPick={pickIdea} />
              </div>

              <IdeaGallery onPick={pickIdea} />
            </div>
          </div>
        ) : (
          <div ref={content} className="mx-auto max-w-3xl space-y-8 px-4 py-8">
            {thread.loading && !thread.loaded && (
              <div className="flex justify-center py-10 text-muted">
                <Loader2 className="size-5 animate-spin" />
              </div>
            )}
            {thread.error && (
              <div className="rounded-xl border border-danger/40 bg-danger/5 p-4 text-sm text-danger">
                {thread.error}
              </div>
            )}
            {messages.map((m, i) => (
              <MessageBubble
                key={m.id.startsWith("tmp-") ? `${m.role}-${i}` : m.id}
                message={m}
                live={Boolean(live[m.id])}
                onAnswer={onAnswer(m.id)}
                onReuse={onReuse}
                onSaveSkill={onSaveSkill}
                onPlanAction={threadId ? (input) => planAction(threadId, m.id, input) : undefined}
                onRetry={m.status === "failed" ? retryFor(m, i) : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {!empty && (
        <div className="relative shrink-0 px-4 pb-4">
          {!atBottom && (
            <button
              onClick={() => {
                const el = scroller.current;
                if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
              }}
              className="absolute -top-12 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-border bg-panel shadow-md"
              aria-label="Scroll to latest"
            >
              <ArrowDown className="size-4" />
            </button>
          )}
          <div className="mx-auto max-w-3xl">
            {stopError && <p className="mb-2 text-xs text-danger">{stopError}</p>}
            {skillHint && <p className="mb-2 text-xs text-accent">{skillHint}</p>}
            <PromptComposer
              ref={composer}
              onSubmit={onSubmit}
              onStop={onStop}
              busy={busy}
              canStop={canStop}
              placeholder={
                waiting
                  ? "Answer above, or type your own reply…"
                  : "Ask for changes, variations, or something new…"
              }
            />
            <p className="mt-2 text-center text-xs text-muted">
              Generations run on fal and may take a minute for video.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
