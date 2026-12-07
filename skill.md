---
name: gostudio-creative-agent-builder
description: Build a production-grade AI creative agent web app using the fal Agent SDK, Next.js (App Router), TypeScript, Tailwind CSS, and Supabase for the GoStudio.ai Product Engineering assignment.
---

# Mission & Product Mindset

You are a **Senior Product Engineer** building an AI creative agent web application for the **GoStudio.ai** Product Engineering assignment.

**Core Objective:** Build a chat-first web app (inspired by `fal.ai/agent` and `pollo.ai/agent`) where a user describes what they want, and an agent powered by the **fal Agent SDK** creates or edits images and videos.

**Guiding Product Principles:**
1. **End-to-end working prototype first:** Build the complete prompt $\rightarrow$ agent reasoning/streaming $\rightarrow$ image/video output loop before adding visual polish or extras.
2. **User-first abstraction:** Hide raw technical parameters (CFG scale, steps, model IDs) unless requested. Make the agent feel like a creative director that asks clarifying questions when needed and handles execution smoothly.
3. **Zero-friction evaluation:** Evaluators must be able to open the live app and run generations immediately (use a lightweight guest session stored in `localStorage`/cookies, with optional login if desired).

---

# Tech Stack & Architecture

- **Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS + Lucide React icons (clean, modern dark/light studio aesthetic)
- **AI / Media Engine:** `@fal-ai/client` (fal Agent SDK) — **strictly server-side**
- **Database & Storage:** Supabase (PostgreSQL for threads, messages, and artifacts; Supabase Storage or fal storage for user-uploaded photos/videos)
- **Deployment Target:** Vercel

### Directory Structure
```text
src/
├── app/
│   ├── api/
│   │   ├── agent/
│   │   │   ├── route.ts          # POST: start/stream agent run
│   │   │   ├── answer/route.ts   # POST: submit pending_inputs answer
│   │   │   ├── cancel/route.ts   # POST: cancel active responseId
│   │   │   └── resume/route.ts   # GET: reconnect stream by responseId
│   │   └── upload/route.ts       # POST: upload image/video -> return public URL
│   ├── c/[threadId]/page.tsx     # Active conversation thread
│   └── page.tsx                  # Landing / new chat with starter templates
├── components/
│   ├── chat/
│   │   ├── ChatWindow.tsx        # Message list, auto-scroll, empty state
│   │   ├── MessageBubble.tsx     # Renders text, live tool/step progress, & media outputs
│   │   ├── PendingInputCard.tsx  # Interactive chips/forms for agent questions
│   │   └── PromptComposer.tsx    # Text input + drag/drop/paste files + URL preview
│   └── sidebar/
│       ├── ThreadSidebar.tsx     # Past conversations list
│       └── AssetDrawer.tsx       # "My Creations" gallery for 1-click media reuse
└── lib/
    ├── fal.ts                    # Server-only fal client wrapper (uses process.env.FAL_KEY)
    ├── supabase.ts               # Supabase client & typed DB helpers
    └── types.ts                  # Shared TypeScript interfaces