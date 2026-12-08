-- GoStudio creative agent: Supabase schema.
-- Run once in the Supabase SQL editor (or `supabase db push`).
--
-- All reads/writes happen server-side with the service-role key and are
-- scoped by guest_id (an httpOnly cookie). RLS is enabled with no policies, so
-- the anon key cannot read or write anything directly.

create extension if not exists "pgcrypto";

create table if not exists public.threads (
  id                  uuid primary key default gen_random_uuid(),
  guest_id            text not null,
  title               text not null default 'New chat',
  fal_conversation_id text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists threads_guest_updated_idx
  on public.threads (guest_id, updated_at desc);

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  thread_id    uuid not null references public.threads (id) on delete cascade,
  role         text not null check (role in ('user', 'assistant')),
  text         text not null default '',
  attachments  jsonb not null default '[]'::jsonb,
  response_id  text,
  status       text not null default 'queued',
  snapshot     jsonb,
  answers      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default clock_timestamp()
);
-- For databases created before the answers column existed:
alter table public.messages add column if not exists answers jsonb not null default '{}'::jsonb;
create index if not exists messages_thread_created_idx
  on public.messages (thread_id, created_at);
create index if not exists messages_response_idx
  on public.messages (response_id);

create table if not exists public.creations (
  id              uuid primary key default gen_random_uuid(),
  guest_id        text not null,
  -- Null for studio results (Enhance, Templates, Animate, 3D), which have no chat.
  thread_id       uuid references public.threads (id) on delete cascade,
  message_id      uuid references public.messages (id) on delete cascade,
  fal_artifact_id text not null,
  media_type      text not null,
  url             text not null,
  mime_type       text,
  prompt          text,
  created_at      timestamptz not null default now(),
  unique (guest_id, fal_artifact_id)
);
create index if not exists creations_guest_created_idx
  on public.creations (guest_id, created_at desc);
-- Migration for databases created before studio results were saved.
alter table public.creations alter column thread_id drop not null;
alter table public.creations alter column message_id drop not null;

alter table public.threads   enable row level security;
alter table public.messages  enable row level security;
alter table public.creations enable row level security;

-- Saved skills: reusable prompt recipes that run in one click.
create table if not exists public.skills (
  id          uuid primary key default gen_random_uuid(),
  guest_id    text not null,
  name        text not null,
  description text not null default '',
  prompt      text not null,
  options     jsonb not null default '{}'::jsonb,
  needs_media boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists skills_guest_created_idx
  on public.skills (guest_id, created_at desc);
alter table public.skills enable row level security;

-- Public bucket for permanent copies of generated media (fal links expire).
-- The server also creates it on first use; this makes it explicit.
insert into storage.buckets (id, name, public)
values ('creations', 'creations', true)
on conflict (id) do nothing;
