# GoStudio Agent

A chat-first creative agent. You describe what you want, and an agent built on the **fal Agent SDK** creates or edits images and videos. It asks clarifying questions when the request is ambiguous and streams its progress as it works.

Built with Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Lucide, `@fal-ai/client` (Agent SDK, server-side only), and Supabase.

## Run locally

```bash
npm install
cp .env.example .env.local   # add FAL_KEY (a key with the AGENT permission preset)
npm run dev                  # http://localhost:3000
```

- **Supabase is optional locally.** Without `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, the app uses an in-memory store that is lost on restart.
- **No fal key?** `FAL_MOCK=1 npm run dev` swaps in a local test double ([src/lib/fal-mock.ts](src/lib/fal-mock.ts)). It produces placeholder images instead of real generations. Use it to exercise the UI (streaming, questions, progress, resume, cancel, gallery) without spending credits. It is for local development and testing only.

## Deploy (Vercel + Supabase)

1. Create a Supabase project and run [supabase/schema.sql](supabase/schema.sql) in its SQL editor.
2. Import the repo into Vercel and set `FAL_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. Optional: for login, also set `SUPABASE_ANON_KEY` and, in Supabase → Auth → URL configuration, add `https://<your-domain>/**` as a redirect URL (covers `/auth/confirm` and the password-reset link).
4. Deploy. Evaluators can open the URL and start generating with no sign-up. Each visitor gets an httpOnly guest cookie that scopes their chats and creations.

## Features

- **Streaming chat**: the agent's replies, steps and progress update live; reload mid-run and it re-attaches.
- **Media**: images as cards (lightbox, refine, animate, download), videos in a player, audio in a player card, 3D models in an interactive `<model-viewer>`, and running work as live progress cards.
- **Upload** images, video or audio (drag & drop, paste, file picker) or paste a direct media URL.
- **Model selection** (composer → *Models*): pin a fal model per task (image, text→video, image→video, music, voice-over, sound effects, image→3D) and set aspect ratio, resolution, duration and audio. Sent as the SDK's `fal.generation_settings_overrides` (`preferredModels` + `preferences`). The list comes live from `agent.models.list()`.
- **Audio & 3D generation**: choose *Audio* or *3D* as the output, or use a skill.
- **Credits & cost**: every reply shows its cost (≈ estimate while running, final charge when settled). A header badge shows your fal balance and opens a panel with this chat's spend by images, video, audio and 3D (from `agent.conversations.generationSummary`), your total across chats, and a top-up link. Showing the balance needs a key with billing access in `FAL_ADMIN_KEY`; without it the badge shows your total spend instead.
- **Conversation history**: list, search, reopen, delete, start new.
- **Saved skills**: reusable recipes (prompt + output, style, quality, models) that run in one click from the sidebar or the Skills library. Includes built-in starters; save any of your prompts with *Save as skill*. Skills that need your media ask for it first.
- **OpenUI forms** for the agent's questions and approvals: each pending input is converted to OpenUI Lang (`jsonToOpenUI`) and rendered by `@openuidev/react-lang`'s `<Renderer>` with our component library ([src/components/openui](src/components/openui)). Answers come from OpenUI form state and are validated against the SDK's rules.
- **User login** (optional): a dedicated `/login` page with email + password, sign-up, forgot/reset password and Google/Facebook buttons (they work once those providers are switched on in Supabase). Guest chats, creations and skills move to the account on first sign-in. Without auth configured, the app runs guest-only.

## How it works

```
Browser ──POST /api/agent──▶ route handler ──agent.stream()──▶ fal Agent
   ▲                              │  (persists snapshots → Supabase)
   └──────── SSE snapshots ◀──────┘
```

- **Streaming.** The SDK yields complete response *snapshots*, not deltas. The server forwards each one as an SSE frame. The client replaces its state with each frame and never goes backwards (`sequence_number`).
- **Durable submission.** Following the SDK's guidance for apps that store task state, a run is submitted with `responses.create()` under an idempotency key. The response ID is saved before observation starts with `responses.stream(id)`.
- **Runs survive disconnects.** The agent runs on fal regardless of our connection. Each assistant message stores its `responseId`. If you reload or come back to a chat mid-run, the client re-attaches through `GET /api/agent/resume` (`agent.responses.stream(id)`). The server also keeps observing after a browser disconnects, up to `maxDuration`, so results still get saved.
- **Clarifying questions.** Requests are sent with `fal.on_ambiguity: "ask"`. When `phase === "waiting_for_input"`, the UI renders `pending_inputs` as tappable chips and free-text fields (`PendingInputCard`). Answers go to `POST /api/agent/answer` (`responses.answer`) with a stable idempotency key, then the stream resumes. The exact answer body is saved before submission. If fal reports `fal.pending_submission`, the Retry button replays that saved body with the same key, as the docs require. If a question has gone stale, the server returns the current snapshot so the UI shows the latest pending inputs. A typed reply in the composer answers a free-text question directly.
- **Follow-ups** reuse the thread's fal `conversation` id, so "make it warmer" refers to the last result. Reusing a creation sends it as `fal.input_artifact` (no re-upload).
- **Uploads.** `/api/upload` asks fal storage for a presigned URL server-side. The browser then PUTs the file straight to it, so large videos never hit the ~4.5 MB serverless body limit. If the direct upload fails, small files fall back to a server-side multipart upload.
- **User-first abstraction.** Model IDs and raw parameters stay out of the UI. Operations show as "Creating video" or "Editing image" with progress, and the model ID appears only on hover.
- **Security.** `FAL_KEY` and the Supabase service-role key stay on the server (`server-only`). All data access goes through route handlers scoped by guest id. RLS is enabled with no public policies.

### API

| Route | Purpose |
|---|---|
| `POST /api/agent` | Start a run (new or existing thread) and stream SSE |
| `GET /api/agent/resume?messageId=` | Re-attach to a run by its stored responseId |
| `POST /api/agent/answer` | Answer a clarification or approval |
| `POST /api/agent/cancel` | Cancel the active response |
| `POST /api/upload` | Presign (JSON) or upload (multipart) media |
| `GET /api/threads`, `GET/DELETE /api/threads/:id` | Chat history |
| `GET /api/creations` | "My creations" gallery |

## Known limitations / next steps

- The Agent SDK is in alpha. `@fal-ai/client` is pinned to `1.11.0-alpha.4`, the version fal's docs specify. Later alphas and the stable `1.11.0` do not include the `agent` module.
- Media URLs point at fal's CDN, and fal may expire them (`url_expires_at`). Production would copy finished creations into Supabase Storage.
- Guest sessions are per-browser. An optional Supabase Auth login could claim a guest's threads.
