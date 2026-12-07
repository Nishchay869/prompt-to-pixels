/**
 * Shared types used by both the server (route handlers) and the client (UI).
 * Agent shapes mirror `@fal-ai/client`'s Agent SDK types but are redeclared
 * here so client components never import the server-only SDK.
 */

export type AgentStatus =
  | "queued"
  | "in_progress"
  | "completed"
  | "incomplete"
  | "failed"
  | "cancelled";

export type AgentPhase =
  | "queued"
  | "running"
  | "waiting_for_input"
  | "cancelling"
  | "finished";

export interface AgentFailure {
  code: string;
  message: string;
}

export interface AgentTextPart {
  type: "output_text";
  text: string;
}

export interface AgentBlockPart {
  type: "fal.block";
  id: string;
  kind: string;
  revision: number;
  fallback_text: string;
  data: unknown;
}

export interface AgentMessageItem {
  id: string;
  type: "message";
  role: "assistant";
  status: "in_progress" | "completed" | "incomplete";
  content: Array<AgentTextPart | AgentBlockPart>;
}

export interface AgentOperationItem {
  id: string;
  type: "fal.operation";
  kind: string;
  name: string;
  status: "queued" | "in_progress" | "completed" | "failed" | "cancelled";
  parent_id?: string;
  artifact_ids: string[];
  error: AgentFailure | null;
  progress?: { completed: number; total?: number; message?: string };
}

export interface AgentArtifactFile {
  role: string;
  url: string;
  mime_type: string;
  url_expires_at?: string | null;
}

export interface AgentArtifactItem {
  id: string;
  type: "fal.artifact";
  kind: "media" | "file" | "data" | "composition";
  media_type?: "image" | "video" | "audio" | "3d";
  revision: 1;
  produced_by?: string;
  files?: AgentArtifactFile[];
  metadata?: Record<string, unknown>;
}

export interface AgentQuestion {
  id: string;
  text: string;
  multiple: boolean;
  options: Array<{ id: string; label: string; description?: string }>;
  allow_text: boolean;
}

export type AgentInputRequestItem = {
  id: string;
  type: "fal.input_request";
  status: "pending" | "answered" | "rejected" | "expired" | "cancelled";
  prompt: string;
  expires_at?: string;
} & (
  | { kind: "clarification"; questions: AgentQuestion[] }
  | {
      kind: "approval";
      target: { item_id: string; revision: number };
      accepted_answers: Array<"approve" | "reject">;
    }
);

export type AgentOutputItem =
  | AgentMessageItem
  | AgentOperationItem
  | AgentArtifactItem
  | AgentInputRequestItem;

export type AgentActivity = {
  id: string;
  turn_id: string;
  label: string;
  status: "running" | "completed";
  started_at: number;
  ended_at?: number;
  duration_ms?: number;
} & (
  | { kind: "tool"; node: string; name?: string }
  | { kind: "reasoning"; content: string }
);

export type AgentAnswer =
  | {
      kind: "answers";
      answers: Array<{
        question_id: string;
        selected_option_ids: string[];
        text?: string;
      }>;
    }
  | { kind: "approval"; decision: "approve" | "reject" };

/**
 * A JSON-safe snapshot of an Agent response. The SDK's derived getters
 * (output_text, artifacts, pending_inputs …) are dropped by JSON.stringify,
 * so the server materialises the ones the UI needs.
 */
export interface AgentSnapshot {
  id: string;
  status: AgentStatus;
  phase: AgentPhase;
  conversation_id: string;
  sequence_number: number;
  output: AgentOutputItem[];
  output_text: string;
  artifacts: AgentArtifactItem[];
  final_artifact_ids: string[];
  pending_inputs: AgentInputRequestItem[];
  pending_submission?: {
    input_request_id: string;
    action: "retry_input";
    error: AgentFailure;
  };
  activities: AgentActivity[];
  error: AgentFailure | null;
  cost_usd: number | null;
  /** settled = final charge; estimated/reserved = provisional while running. */
  cost_kind?: "settled" | "estimated" | "reserved" | null;
}

// ---------------------------------------------------------------------------
// App domain
// ---------------------------------------------------------------------------

export type MediaKind = "image" | "video" | "audio" | "3d" | "file";

/** Something the user attaches to a prompt: an upload or a past creation. */
export interface Attachment {
  kind: MediaKind;
  url: string;
  mimeType?: string;
  name?: string;
  /** Set when re-using a previous generation: sent as fal.input_artifact. */
  falArtifactId?: string;
}

export type MessageStatus =
  | "queued"
  | "running"
  | "waiting_for_input"
  | "completed"
  | "failed"
  | "cancelled"
  | "incomplete";

export interface Thread {
  id: string;
  guest_id: string;
  title: string;
  fal_conversation_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  thread_id: string;
  role: "user" | "assistant";
  text: string;
  attachments: Attachment[];
  response_id: string | null;
  status: MessageStatus;
  snapshot: AgentSnapshot | null;
  /** Exact answer bodies by input request id, saved before submission so a
   * fal.pending_submission can be replayed with the same body + key. */
  answers?: Record<string, AgentAnswer>;
  created_at: string;
}

export interface Creation {
  id: string;
  guest_id: string;
  thread_id: string;
  message_id: string;
  fal_artifact_id: string;
  media_type: MediaKind;
  url: string;
  mime_type: string | null;
  prompt: string | null;
  created_at: string;
}

/** Credits panel data from /api/credits. */
export interface CreditsInfo {
  /** fal account balance; null when the key can't read billing. */
  balance: { amount: number; currency: string } | null;
  balanceNote: string | null;
  /** Total generation spend across this owner's chats (USD). */
  spent: number;
  runs: number;
}

/** Per-chat generation summary from fal (USD). */
export interface ChatCost {
  total: number;
  counts: { image: number; video: number; audio: number; model3d: number };
  costs: { image: number; video: number; audio: number; model3d: number };
  unpriced: number;
}

/** A saved, reusable recipe that runs in one click. */
export interface Skill {
  id: string;
  name: string;
  description: string;
  prompt: string;
  /** ComposeOptions (intent, style, quality, models, prefs). */
  options: Record<string, unknown>;
  needs_media: boolean;
  builtin?: boolean;
  created_at?: string;
}

/** Server-sent events emitted by /api/agent and /api/agent/resume. */
export type StreamEvent =
  | {
      type: "meta";
      threadId: string;
      title: string;
      userMessage?: Message;
      assistantMessage: Message;
    }
  | { type: "accepted"; responseId: string }
  | { type: "snapshot"; snapshot: AgentSnapshot }
  | { type: "done"; snapshot: AgentSnapshot | null; status: MessageStatus }
  | { type: "error"; message: string };

export function statusFromSnapshot(s: AgentSnapshot): MessageStatus {
  if (s.status === "completed") return "completed";
  if (s.status === "failed") return "failed";
  if (s.status === "cancelled") return "cancelled";
  if (s.status === "incomplete") return "incomplete";
  if (s.phase === "waiting_for_input" || s.pending_submission)
    return "waiting_for_input";
  if (s.status === "queued") return "queued";
  return "running";
}

export const TERMINAL_STATUSES: MessageStatus[] = [
  "completed",
  "failed",
  "cancelled",
  "incomplete",
];

export function isSettled(status: MessageStatus) {
  return TERMINAL_STATUSES.includes(status);
}
