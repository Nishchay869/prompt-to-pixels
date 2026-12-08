# Prompt to Pixel

**A chat-first creative studio built on the fal Agent SDK.** Describe what you want, and an agent creates or edits images, video, audio and 3D for you. It asks when something's unclear, lets you edit its plan before it spends money, and shows what every run costs.

**Live:** https://prompt-to-pixels.vercel.app  ·  **Demo video (2 min):** recorded with `npm run demo:record` (see below)

Built with Next.js 16 (App Router, TypeScript), Tailwind CSS v4, `@fal-ai/client` (Agent SDK, server-side only), OpenUI, and Supabase (Postgres, Auth, Storage). Deployed on Vercel.

---

## What it does

| Area | Feature |
|---|---|
| **Chat** | The agent's replies, steps and progress stream live. Reload mid-run and it re-attaches; the run keeps going on fal. |
| **Results** | Images as cards with lightbox, refine, animate and download. Videos in a player, audio in a player card, 3D models in an interactive viewer, and running work as live progress cards. |
| **Inputs** | Upload images, video or audio (drag and drop, paste, picker), or paste a media URL. Reuse any past creation in one click. |
| **Clarifying questions** | The agent's questions and approvals render as **OpenUI** forms: tappable options plus free text, validated against the SDK's rules. |
| **Editable plan** | Turn on *Plan first*: the agent proposes a plan, and you edit, reorder, add or remove steps and add approval checkpoints. Then **Save**, **Run** or **Approve**. |
| **Model selection** | Pin a fal model per task (image, text→video, image→video, music, voice-over, SFX, image→3D) and set aspect ratio, resolution, duration and audio. Or leave it on Auto. |
| **Cost** | Each reply shows its cost: an estimate while running, the charge once settled. A credits panel shows your fal balance, this chat's spend by media type, and the total. |
| **Skills** | Reusable recipes (prompt plus output, style and model settings) that run in one click. Built-in starters, and *Save as skill* from any prompt. |
| **History** | List, search, reopen and delete conversations. **My creations** gallery. |
| **Accounts** | Zero-friction guest sessions. Optional email/password and Google sign-in (Supabase Auth), with password reset. Guest work moves to the account on sign-in. |
| **Permanent media** | Finished files are copied from fal's expiring links into Supabase Storage, so history never breaks. |

## Run it locally

```bash
npm install
cp .env.example .env.local      # fill in the values below
npm run dev                     # http://localhost:3000
```

| Variable | Required | What for |
|---|---|---|
| `FAL_KEY` | yes | fal key with the **AGENT** permission preset |
| `SUPABASE_URL` | for persistence | Project URL, e.g. `https://xyz.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | for persistence | `service_role` / `sb_secret_…` key (server only) |
| `SUPABASE_ANON_KEY` | for login | `anon` / `sb_publishable_…` key |
| `FAL_ADMIN_KEY` | optional | fal key with billing access, only to show the credit balance |

- **No Supabase?** The app runs with an in-memory store, which is fine for trying it out.
- **No fal key?** `FAL_MOCK=1 npm run dev` uses a local test double with placeholder media and no cost, which is handy for UI work and tests.
- Common mistakes are tolerated: a URL pasted with `/rest/v1/`, or the two Supabase keys swapped.

### Supabase setup
1. Run [`supabase/schema.sql`](supabase/schema.sql) in the SQL editor. It creates the tables, RLS and the `creations` storage bucket.
2. **Authentication → URL Configuration:** set Site URL to your app URL, and add `https://<your-app>/**` and `http://localhost:3000/**` as redirect URLs.
3. Optional Google sign-in: enable it under **Sign In / Providers**, using a Google OAuth client whose redirect URI is `https://<project>.supabase.co/auth/v1/callback`.

## Deploy (Vercel)
Import the repo, add the environment variables above, and deploy. Use Node.js 22 or newer.

## Tests

```bash
npm test          # unit tests (Vitest): 22 tests
npm run test:e2e  # end-to-end (Playwright, installed Chrome): 3 user journeys
```

- **Unit tests** cover option sanitising and SDK override mapping, OpenUI program generation and answer validation, auth guards (open-redirect, credentials, error mapping), Supabase env repair, cost formatting and skill validation.
- **End-to-end tests** build the app and run it against the mock agent and in-memory store, so they need no keys and cost nothing. They cover:
  - prompt → OpenUI question → images with cost → history and gallery
  - Plan first → edit plan → save → approve and run
  - login in guest mode

## How it works

```
Browser ──POST /api/agent──▶ route handler ──responses.create()──▶ fal Agent
   ▲                           │ save responseId, then responses.stream(id)
   └──── SSE snapshots ◀───────┘ persist snapshots → Supabase; copy media → Storage
```

- **Durable runs.** Following the SDK's guidance for apps that store task state, a run is submitted with `responses.create()` under an idempotency key. The response ID is saved before observation starts. The SDK yields complete snapshots, not deltas, and the client replaces its state from each one, ordered by `sequence_number`. A dropped connection or a page reload re-attaches through `/api/agent/resume`.
- **Questions and approvals.** `fal.on_ambiguity: "ask"` lets the agent ask. Pending inputs are converted to an OpenUI element tree and serialised with `jsonToOpenUI`. They render through OpenUI's `<Renderer>` with our own component library, and answers are read from OpenUI form state. Each answer body is saved before submission, so a `fal.pending_submission` can be replayed with the same body and idempotency key. Stale questions show the latest state.
- **Editable plan.** *Plan first* sends `reviewBeforeGenerating`. Plan blocks become an editor that calls `agent.plans.update` (revision-checked, reloading on 409), `agent.plans.run`, or approves the pending approval. Running may continue the same response or start a new one, and either is streamed into the chat.
- **Model selection** maps to per-response `fal.generation_settings_overrides` (`preferredModels`, `preferences`). The model list comes live from `agent.models.list()`.
- **Cost** comes from each response's `usage.cost` (estimated or settled), per-chat `agent.conversations.generationSummary()`, and fal's account billing API for the balance.
- **Uploads** use a server-signed fal storage URL. The browser uploads directly, so large videos skip Vercel's request-size limit.
- **Security.** fal and Supabase secrets stay on the server (`server-only`). Every query is scoped to the signed-in user or the guest cookie, and RLS is enabled with no public policies. Post-login redirects are same-site only.

### API

| Route | Purpose |
|---|---|
| `POST /api/agent` | Start a run (new or existing chat) and stream SSE |
| `GET /api/agent/resume?messageId=` | Re-attach to a run |
| `POST /api/agent/answer` | Answer a question or approval (replays the saved body on retry) |
| `POST /api/agent/plan` | Save, run, approve or reject an editable plan |
| `POST /api/agent/cancel` | Cancel a run |
| `GET /api/models?task=` | Models available for a task |
| `GET /api/credits`, `GET /api/threads/:id/cost` | Balance, total spend, per-chat cost |
| `GET,POST /api/skills`, `PATCH,DELETE /api/skills/:id` | Saved skills |
| `GET /api/threads`, `GET,DELETE /api/threads/:id` | History |
| `GET /api/creations` | Gallery |
| `POST /api/upload` | Signed upload URL, or small-file upload |
| `/api/auth/*`, `/auth/confirm`, `/auth/oauth` | Sign-in, sign-up, reset, OAuth and email links |

### Project layout

```
src/
├── app/
│   ├── (app)/            studio: landing + /c/[threadId]
│   ├── (auth)/           /login, /login/reset, /terms, /privacy
│   ├── api/              route handlers (above)
│   └── auth/             email-link and OAuth callbacks
├── components/
│   ├── chat/             ChatWindow, MessageBubble, PromptComposer, PlanEditor,
│   │                     PendingInputCard, ModelPanel, CreditsBadge, IdeaGallery
│   ├── openui/           OpenUI component library + program builder
│   ├── sidebar/          ThreadSidebar, AssetDrawer
│   ├── skills/ auth/ media/ ui/
└── lib/                  fal.ts, agent-stream.ts, chat-store.ts, supabase.ts,
                          storage.ts, presets.ts, auth.ts, types.ts, fal-mock.ts
tests/unit, tests/e2e     Vitest + Playwright
scripts/record-demo.mjs   scripted demo recording
```

## Recording the demo

```bash
BASE_URL=http://localhost:3000 npm run demo:record   # → demo/prompt-to-pixel-demo.webm (~2 min)
```

The script drives the real UI with on-screen captions. Run it against the mock agent, or against a deployment with a real fal key for real media (`DEMO_MOCK=0` hides the placeholder note). `DEMO_PACE` changes the speed, and `DEMO_CHROME_PATH` picks a Chrome build. The video is git-ignored; share it via YouTube, Loom or Drive.

## Known limitations

- The Agent SDK is alpha. `@fal-ai/client` is pinned to `1.11.0-alpha.4`, the version fal's docs use.
- Parts of the plan API aren't documented: whether running continues the same response, and the order of approve vs run. The editor handles both cases.
- Media files over 50 MB stay on fal's CDN instead of being copied to Storage.
- Showing the credit balance needs a fal key with billing access.
