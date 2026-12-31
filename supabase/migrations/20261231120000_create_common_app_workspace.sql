-- Common App Workspace — user-owned storage for the in-AppGap Common Application
-- preparation experience (dashboard → Application → Common App).
--
-- Two owner-scoped tables, following the same conventions as the other
-- user-owned data (courses / activities / personal_statements):
--   common_app_forms   — one row per user: the student's own answers to the
--                        Common App sections, kept as per-section JSONB so the
--                        field set can evolve per application cycle without a
--                        migration each time. The shape of each blob is validated
--                        defensively in application code (src/lib/common-app), so
--                        a row written under an older schema never breaks loading.
--   common_app_reviews — one row per user: the latest Gappy review run, stored
--                        alongside a hash of the EXACT form content that was
--                        reviewed so the UI can mark feedback "potentially out of
--                        date" after the student edits, and offer a re-run.
--
-- Activities are NOT duplicated here — the Activities & Experiences section reads
-- the existing `activities` table (the Common App workspace links out to the
-- Activities editor), so a student maintains one canonical activity list.
--
-- This is sensitive student + family information. Access is strictly owner-scoped
-- with granular per-operation RLS; nothing is readable by anon or by other users.

-- ─── common_app_forms ─────────────────────────────────────────────────────────

create table if not exists public.common_app_forms (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null unique
                      references public.profiles(id) on delete cascade,
  -- The application cycle these answers target (e.g. '2026-2027'). Drives which
  -- cycle's field definitions the app renders; see src/lib/common-app/cycle.ts.
  application_cycle text not null default '2026-2027',

  -- Per-section answers. Each is a free-form JSON object whose keys are the field
  -- ids declared in the section schema; validated in app code on read/write.
  profile           jsonb not null default '{}'::jsonb,
  family            jsonb not null default '{}'::jsonb,
  education         jsonb not null default '{}'::jsonb,
  testing           jsonb not null default '{}'::jsonb,
  writing           jsonb not null default '{}'::jsonb,
  courses_grades    jsonb not null default '{}'::jsonb,

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.common_app_forms enable row level security;

-- user_id is already uniquely indexed by the UNIQUE constraint; no extra index
-- needed for the owner lookup.

create policy "common_app_forms_select" on public.common_app_forms
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "common_app_forms_insert" on public.common_app_forms
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "common_app_forms_update" on public.common_app_forms
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "common_app_forms_delete" on public.common_app_forms
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ─── common_app_reviews ───────────────────────────────────────────────────────

create table if not exists public.common_app_reviews (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null unique
                           references public.profiles(id) on delete cascade,

  -- A stable hash of the normalized form content that was reviewed. The client
  -- recomputes the hash of the current form; if it differs, the stored review is
  -- shown as "potentially out of date" and a re-run is offered. Keeping AI
  -- feedback pinned to the exact reviewed version is a hard requirement.
  reviewed_hash          text not null,

  -- The review payload: an array of anchored comments. Validated in app code
  -- (src/lib/ai/common-app/review.ts) on read.
  comments               jsonb not null default '[]'::jsonb,
  -- A compact, deterministic readiness summary computed at review time
  -- (counts by category/severity, completion, outstanding items).
  summary                jsonb not null default '{}'::jsonb,

  -- Audit / cost accounting (same columns as writing_analyses).
  model                  text,
  prompt_tokens          integer,
  completion_tokens      integer,

  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

alter table public.common_app_reviews enable row level security;

create policy "common_app_reviews_select" on public.common_app_reviews
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "common_app_reviews_insert" on public.common_app_reviews
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "common_app_reviews_update" on public.common_app_reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "common_app_reviews_delete" on public.common_app_reviews
  for delete to authenticated
  using (user_id = (select auth.uid()));
