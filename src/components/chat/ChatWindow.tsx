"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowLeft, Images, Loader2, LogIn, Menu, SquarePen } from "lucide-react";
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
import { MessageBubble, mediaKind, primaryFile } from "./MessageBubble";
import { FollowUpSuggestions } from "@/components/openui/FollowUps";
import { PromptComposer, type ComposerHandle } from "./PromptComposer";
import { QuickStarts, type Idea } from "./IdeaGallery";
import { Landing, LANDING_NAV } from "@/components/landing/Landing";
import { hero, photos } from "@/components/landing/content";
import { TiltPhoto } from "@/components/landing/TiltPhoto";
import { sanitizeOptions, type ComposeOptions } from "@/lib/presets";
import clsx from "clsx";

/** sessionStorage key for a prompt typed before logging in. */
const PENDING_PROMPT_KEY = "p2p:pending-prompt";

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
    focusComposer,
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
  // Reset to the top only when arriving on the landing page — not on every
  // scroll-state change, or reaching the bottom would bounce back to the top.
  useLayoutEffect(() => {
    if (!hasMessages && scroller.current) scroller.current.scrollTop = 0;
  }, [hasMessages]);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !hasMessages) return;
    if (atBottom) el.scrollTop = el.scrollHeight;
  }, [lastSig, atBottom, hasMessages]);

  // Images, videos and 3D previews finish loading after the message renders
  // and make it taller. Keep following the newest content while the user is
  // at the bottom (they can still scroll up to read; that pauses following).
  const content = useRef<HTMLDivElement>(null);
  // Mirrors `atBottom` synchronously, so streaming updates and resizes never
  // act on a stale value (that lag used to yank the view back down while the
  // user was scrolling up).
  const atBottomRef = useRef(atBottom);
  const lastScrollTop = useRef(0);
  const setFollow = useCallback((follow: boolean) => {
    atBottomRef.current = follow;
    setAtBottom(follow);
  }, []);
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
      // Creating needs an account: keep the prompt, log in, come back here.
      if (auth.enabled && auth.loaded && !auth.user) {
        try {
          if (text) sessionStorage.setItem(PENDING_PROMPT_KEY, text);
        } catch {
          // storage unavailable (private mode): the prompt is just lost
        }
        router.push(`/login?next=${encodeURIComponent(threadId ? `/c/${threadId}` : "/")}`);
        return;
      }
      setStopError(null);
      setSkillHint(null);
      setFollow(true);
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
    [threadId, router, waitingMsg, textAnswerable, setFollow, auth],
  );

  // Back from logging in: put the prompt they typed before back in the box.
  useEffect(() => {
    if (!auth.user) return;
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(PENDING_PROMPT_KEY);
      sessionStorage.removeItem(PENDING_PROMPT_KEY);
    } catch {
      return;
    }
    if (pending) composer.current?.setText(pending);
  }, [auth.user]);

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

  // Next-step suggestions under the latest finished reply. A click runs the
  // suggestion with that reply's media attached, so the user doesn't retype.
  const last = messages[messages.length - 1];
  const followUp = (() => {
    if (busy || !last || last.role !== "assistant" || last.status !== "completed" || !last.snapshot) return null;
    const s = last.snapshot;
    const finals = new Set(s.final_artifact_ids);
    const media = s.artifacts.filter((a) => a.kind === "media" && primaryFile(a));
    const chosen = (media.some((a) => finals.has(a.id)) ? media.filter((a) => finals.has(a.id)) : media).slice(0, 4);
    const attachments: Attachment[] = chosen.map((a) => {
      const f = primaryFile(a)!;
      return { kind: mediaKind(a), url: f.url, mimeType: f.mime_type, falArtifactId: a.id };
    });
    const asked = [...messages].reverse().find((m) => m.role === "user");
    return {
      messageId: last.id,
      prompt: asked?.text ?? "",
      reply: s.output_text ?? "",
      kinds: [...new Set(attachments.map((a) => a.kind))],
      attachments,
    };
  })();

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

  // One click runs the idea. Ideas that need the user's photo or video still
  // open the file picker first, with the prompt ready to send.
  const pickIdea = (idea: Idea) => {
    const options = { intent: idea.options?.intent ?? "auto", styleId: idea.options?.styleId ?? null };
    if (idea.needsMedia && staged.length === 0) {
      composer.current?.setText(idea.prompt);
      composer.current?.setOptions(options);
      scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
      composer.current?.openFilePicker();
      return;
    }
    onSubmit(idea.prompt, staged, sanitizeOptions(options));
    setAttachments(() => []);
  };

  // Landing-page CTAs bring the visitor back to the prompt box.
  // Members get the app home (sidebar, credits, ideas). Visitors, and anyone
  // whose session hasn't loaded yet, get the clean marketing site.
  const member = auth.loaded && (Boolean(auth.user) || !auth.enabled);

  const startCreating = () => {
    scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
    focusComposer();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {empty ? (
        <header className="absolute inset-x-0 top-0 z-10 flex h-16 items-center gap-4 border-b border-rule bg-ink/85 px-5 backdrop-blur-md sm:gap-6 sm:px-8">
          {member && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="-ml-1.5 p-1.5 text-stone hover:text-ivory md:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </button>
          )}
          <Link href="/" className="font-display text-xl whitespace-nowrap text-ivory">
            Prompt to <em className="italic">Pixel</em>
          </Link>
          <nav aria-label="Page sections" className="mx-auto hidden items-center gap-1 lg:flex">
            {LANDING_NAV.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={(e) => {
                  e.preventDefault();
                  document.querySelector(l.href)?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-3 py-1.5 text-[13px] text-stone transition-colors hover:text-ivory"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            {member ? (
              <>
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 text-[13px] whitespace-nowrap text-stone transition-colors hover:text-ivory"
                >
                  <Images className="size-4" />
                  <span className="hidden sm:inline">My creations</span>
                </button>
              </>
            ) : (
              <Link href="/login?next=%2F" className="hidden px-3 py-2 text-[13px] whitespace-nowrap text-stone transition-colors hover:text-ivory sm:block">
                Log in
              </Link>
            )}
            <button
              type="button"
              onClick={startCreating}
              className="bg-crimson px-3 py-2 text-[12px] tracking-[0.06em] whitespace-nowrap text-ivory uppercase transition-colors hover:bg-crimson-hover sm:px-4 sm:text-[13px]"
            >
              Start creating
            </button>
          </div>
        </header>
      ) : (
      <header
        className={clsx(
          "z-10 flex h-14 shrink-0 items-center gap-2 px-3 md:px-5",
          empty
            ? "absolute inset-x-0 top-0 border-b border-rule bg-ink/85 backdrop-blur-md"
            : "border-b border-rule",
        )}
      >
        <button
          onClick={() => setSidebarOpen(true)}
          className="p-1.5 text-stone hover:text-ivory md:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        {!empty && (
          <>
            <Link
              href="/"
              className="group flex shrink-0 items-center gap-1.5 px-1.5 py-1 text-[13px] text-stone transition-colors hover:text-ivory"
            >
              <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
              <span className="hidden sm:inline">Home</span>
              <span className="sr-only sm:hidden">Home</span>
            </Link>
            <span aria-hidden className="h-4 w-px shrink-0 bg-rule" />
          </>
        )}
        <h1 className="min-w-0 flex-1 truncate text-sm text-ivory">
          {threadId ? thread.title ?? "" : ""}
        </h1>
        {!empty && (
          <Link
            href="/"
            title="New chat (⌘⇧O)"
            className="flex items-center gap-1.5 border border-rule px-2.5 py-1.5 text-[13px] text-ivory/90 transition-colors hover:border-ivory/40 hover:text-ivory"
          >
            <SquarePen className="size-3.5" />
            <span className="hidden sm:inline">New chat</span>
          </Link>
        )}
        <button
          onClick={() => setDrawerOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] text-stone transition-colors hover:text-ivory"
        >
          <Images className="size-4" />
          <span className="hidden sm:inline">My creations</span>
        </button>
        {auth.loaded && !auth.user && (
          <Link
            href={`/login?next=${encodeURIComponent(threadId ? `/c/${threadId}` : "/")}`}
            className={clsx(
              "flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium",
              "bg-crimson text-ivory hover:bg-crimson-hover",
            )}
          >
            <LogIn className="size-4" />
            Sign in
          </Link>
        )}
      </header>
      )}

      <div
        ref={scroller}
        onWheel={(e) => {
          // Scrolling up is an explicit "stop following", even a few pixels
          // from the bottom (trackpads move in tiny steps).
          if (e.deltaY < 0 && atBottomRef.current) setFollow(false);
        }}
        onScroll={(e) => {
          const el = e.currentTarget;
          const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
          const goingUp = el.scrollTop < lastScrollTop.current - 1;
          lastScrollTop.current = el.scrollTop;
          // Resume following only when the user heads back down to the end.
          setFollow(dist <= 2 || (!goingUp && dist < 80 && (atBottomRef.current || dist < 24)));
        }}
        className="relative min-h-0 flex-1 overflow-y-auto"
      >
        {empty ? (
          <div className="relative min-h-full bg-ink text-ivory">
            <div className="mx-auto max-w-6xl px-5 pt-24 pb-16 sm:px-8 sm:pt-32">
              <div className="grid gap-12 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-7">
                  <p className="flex items-center gap-3 text-[11px] tracking-[0.2em] text-stone uppercase">
                    <span aria-hidden className="h-px w-8 bg-gold" />
                    {hero.kicker}
                  </p>
                  <h2 className="mt-6 font-display text-[3.1rem] leading-[0.98] font-normal tracking-[-0.015em] text-balance sm:text-[4.6rem]">
                    {hero.title} <em className="gold-shine italic">{hero.titleItalic}</em>
                  </h2>
                  <p className="mt-7 max-w-lg text-[18px] leading-relaxed text-stone text-pretty">{hero.body}</p>
                  {!member && (
                    <p className="mt-4 text-sm text-stone sm:hidden">
                      Have an account?{" "}
                      <Link href="/login?next=%2F" className="text-ivory underline underline-offset-4">
                        Log in
                      </Link>
                    </p>
                  )}
                  <div className="mt-10">
                    <PromptComposer
                      ref={composer}
                      variant="hero"
                      onSubmit={onSubmit}
                      busy={busy}
                      canStop={false}
                      autoFocus
                      placeholder={hero.placeholder}
                    />
                    {skillHint && <p className="mt-3 text-xs text-gold">{skillHint}</p>}
                    {member && <QuickStarts onPick={pickIdea} />}
                  </div>
                </div>
                <figure className="lg:col-span-4 lg:col-start-9">
                  {/* A print floating in 3D: tilts toward the pointer, frame parallaxes behind. */}
                  <TiltPhoto
                    {...photos.hats}
                    priority
                    imgClassName="hero-drift"
                    className="mr-6"
                  />
                  <figcaption className="mt-9 flex justify-between text-xs text-stone">
                    <span>
                      <span className="font-display italic">Fig. 0</span> · The knitwear edit
                    </span>
                    <span className="tracking-[0.15em] uppercase">SS / AW</span>
                  </figcaption>
                </figure>
              </div>

              <Landing onStart={startCreating} />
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
            {followUp && !followUp.messageId.startsWith("tmp-") && (
              <FollowUpSuggestions
                messageId={followUp.messageId}
                prompt={followUp.prompt}
                reply={followUp.reply}
                kinds={followUp.kinds}
                onSend={(message) => onSubmit(message, followUp.attachments)}
              />
            )}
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
