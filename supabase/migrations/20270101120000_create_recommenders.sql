-- Rec Letters — the in-AppGap recommendation-letter workspace
-- (dashboard → Application → Rec Letters).
--
-- One owner-scoped table, following the same conventions as the other user-owned
-- data (activities / awards / personal_statements): the list of people a student
-- plans to ask for a letter of recommendation, plus the AI-drafted request email
-- for each. The "brag sheet" / recommender packet the student shows a teacher is
-- NOT stored here — it is compiled on read from the student's existing AppGap data
-- (profile, activities, awards, coursework, narrative), so there is one canonical
-- source and the packet never goes stale.
--
-- The generated request email is stored INLINE on each recommender row (one draft
-- per recommender; re-generating overwrites it) rather than in a child table,
-- because a recommender has at most one current draft and we never keep history.
--
-- This is sensitive student information (names, emails, relationships). Access is
-- strictly owner-scoped with granular per-operation RLS; nothing is readable by
-- anon or by other users. CRUD runs from the user/RLS client (like activities),
-- so authenticated needs table-level GRANTs for every operation — the current
-- Supabase default no longer auto-grants new public tables.

create table if not exists public.recommenders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,

  -- Who they are.
  name text not null default '',
  -- The specific class/subject they taught, free text (e.g. "AP Biology").
  subject text not null default '',
  -- A normalized subject bucket that drives Gappy's coaching (subject diversity,
  -- STEM-for-engineering, core-vs-elective). Validated in app code; one of:
  -- math | science | english | social_studies | world_language | arts | cte |
  -- other. Empty for non-teacher relationships (counselor/coach/…).
  subject_category text not null default '',
  -- How the student knows them: teacher | counselor | coach | mentor | employer |
  -- other. Drives which best-practice rules apply (core-teacher rules only run
  -- for teachers).
  relationship text not null default 'teacher',
  -- Grades during which this person taught / knew the student: subset of
  -- {'9','10','11','12'}. Powers the "prefer 11th/12th-grade" guidance.
  grades text[] not null default '{}',
  -- Optional free-text note on the relationship (how long / in what capacity).
  known_context text not null default '',
  -- Optional contact email (used only to pre-fill the copy-ready draft; the app
  -- never sends mail on the student's behalf).
  email text not null default '',
  -- Where the ask stands: considering | asked | confirmed | submitted.
  status text not null default 'considering'
    check (status in ('considering', 'asked', 'confirmed', 'submitted')),

  -- The AI-drafted request email (one per recommender). Null until generated;
  -- re-generating overwrites. Never sent from AppGap — copy-and-send only.
  email_subject text,
  email_body text,
  email_generated_at timestamptz,
  email_model text,

  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.recommenders enable row level security;

create index if not exists recommenders_user_id_idx
  on public.recommenders (user_id);

create policy "recommenders_select" on public.recommenders
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "recommenders_insert" on public.recommenders
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "recommenders_update" on public.recommenders
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "recommenders_delete" on public.recommenders
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Table-level privileges for the Data API roles. RLS policies alone do not grant
-- table access — the authenticated role also needs a GRANT (the current Supabase
-- default no longer auto-grants new public tables). All four operations run from
-- the user/RLS client.
grant select, insert, update, delete on public.recommenders to authenticated;
