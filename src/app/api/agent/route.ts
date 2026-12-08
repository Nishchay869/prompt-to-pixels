import type { AgentInputContent, AgentRequest } from "@fal-ai/client";
import { agent, isAgentStopped } from "@/lib/fal";
import { pipeAgentToSSE } from "@/lib/agent-stream";
import { HttpError, jsonError } from "@/lib/guest";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { toFalUrl } from "@/lib/fal-hosted";
import type { Attachment } from "@/lib/types";
import { briefFor, sanitizeOptions, toOverrides } from "@/lib/presets";

// Image/video generations can take minutes; the agent keeps running on fal
// past this limit and the client re-attaches via /api/agent/resume.
export const maxDuration = 300;

const MAX_TEXT = 8000;
const MAX_ATTACHMENTS = 8;

/**
 * POST /api/agent: start an agent run in a thread and stream it as SSE.
 * Body: { threadId?: string, text: string, attachments?: Attachment[] }
 */
export async function POST(req: Request) {
  try {
    const guestId = await requireUser(); // owner: user id or guest id
    agent(); // fail fast with a clear message if FAL_KEY is missing

    const body = (await req.json().catch(() => null)) as {
      threadId?: string;
      text?: string;
      attachments?: Attachment[];
      options?: unknown;
    } | null;
    const text = (body?.text ?? "").trim().slice(0, MAX_TEXT);
    const attachments = sanitizeAttachments(body?.attachments);
    if (!text && !attachments.length) {
      throw new HttpError(400, "Describe what you want to create.");
    }

    // fal only takes its own storage URLs; saved creations live in Supabase.
    // Before anything is saved, so a failed copy leaves no half-made message.
    const sendable = await Promise.all(
      attachments.map(async (a) => (a.falArtifactId ? a : { ...a, url: await toFalUrl(a.url) })),
    );

    const repo = db();
    let thread = body?.threadId
      ? await repo.getThread(guestId, body.threadId)
      : null;
    if (body?.threadId && !thread) throw new HttpError(404, "Chat not found.");
    if (!thread) thread = await repo.createThread(guestId, makeTitle(text, attachments));

    const userMessage = await repo.insertMessage({
      thread_id: thread.id,
      role: "user",
      text,
      attachments,
      status: "completed",
    });
    const assistantMessage = await repo.insertMessage({
      thread_id: thread.id,
      role: "assistant",
      text: "",
      status: "queued",
    });

    const options = sanitizeOptions(body?.options);
    const request = buildRequest(
      text,
      sendable,
      thread.fal_conversation_id,
      briefFor(options),
      toOverrides(options),
    );

    return pipeAgentToSSE({
      guestId,
      threadId: thread.id,
      assistantMessageId: assistantMessage.id,
      prompt: text,
      preamble: [
        {
          type: "meta",
          threadId: thread.id,
          title: thread.title,
          userMessage,
          assistantMessage,
        },
      ],
      // Per the SDK docs for apps that store task state: create, persist the
      // response id, then observe. onAccepted can't await durable storage.
      open: async function* ({ accepted }) {
        const created = await agent().responses.create(request, {
          // Retrying an uncertain submit must not start a second paid run.
          idempotencyKey: `run:${assistantMessage.id}`,
        });
        await accepted(created);
        yield created;
        if (!isAgentStopped(created)) {
          yield* agent().responses.stream(created.id);
        }
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}

function buildRequest(
  text: string,
  attachments: Attachment[],
  conversationId: string | null,
  brief: string,
  overrides: ReturnType<typeof toOverrides>,
): AgentRequest {
  const base = text || "Use the attached media as the starting point.";
  const guide = [brief, shouldAskFirst(text, attachments) ? ASK_FIRST : ""].filter(Boolean).join("\n\n");
  const content: AgentInputContent[] = [
    { type: "input_text", text: guide ? `${base}\n\n${guide}` : base },
  ];
  for (const a of attachments) {
    if (a.falArtifactId) {
      content.push({ type: "fal.input_artifact", artifact_id: a.falArtifactId });
    } else if (a.kind === "image") {
      content.push({ type: "input_image", image_url: a.url });
    } else {
      content.push({
        type: "input_file",
        file_url: a.url,
        ...(a.mimeType ? { mime_type: a.mimeType } : {}),
      });
    }
  }

  return {
    input: [{ role: "user", content }],
    ...(conversationId ? { conversation: conversationId } : {}),
    // Let the agent ask a clarifying question instead of guessing.
    fal: {
      on_ambiguity: "ask",
      // Model selection: preferred endpoint per task + generation preferences.
      ...(overrides ? { generation_settings_overrides: overrides } : {}),
    },
  };
}

/**
 * Short prompts with nothing attached ("build car") leave the important
 * choices open, so the agent asks first. Single-choice questions render as
 * one-tap buttons (components/openui), so answering is a click.
 */
const ASK_FIRST =
  "This request is short, so before generating anything ask me 1 to 3 quick questions about what matters most " +
  "(for example the exact subject, style or mood, and format). Make each question single choice with 3 or 4 " +
  "concrete options, best first. Then create it from my answers.";

function shouldAskFirst(text: string, attachments: Attachment[]) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return attachments.length === 0 && words > 0 && words <= 6;
}

function sanitizeAttachments(input: unknown): Attachment[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, MAX_ATTACHMENTS)
    .filter(
      (a): a is Attachment =>
        a &&
        typeof a.url === "string" &&
        /^https:\/\//.test(a.url) &&
        ["image", "video", "audio", "file"].includes(a.kind),
    )
    .map((a) => ({
      kind: a.kind,
      url: a.url,
      mimeType: typeof a.mimeType === "string" ? a.mimeType : undefined,
      name: typeof a.name === "string" ? a.name.slice(0, 200) : undefined,
      // Only real fal artifact ids. Studio creations use our own "studio-…"
      // ids, which fal rejects ("Invalid or unsupported SDK request"); they
      // are sent by URL instead.
      falArtifactId:
        typeof a.falArtifactId === "string" && !a.falArtifactId.startsWith("studio-")
          ? a.falArtifactId
          : undefined,
    }));
}

function makeTitle(text: string, attachments: Attachment[]) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t) return t.length > 60 ? `${t.slice(0, 57)}…` : t;
  return attachments[0]?.kind === "video" ? "Video edit" : "Image edit";
}
