-- College-specific Common App requirements — the verified, provenance-guarded
-- home for "does this college require a given optional Common App section for a
-- given cycle?". The first requirement tracked is the Courses & Grades section
-- (not universal — only some colleges require it), but the table is deliberately
-- EXTENSIBLE via `requirement_kind` so other college-specific Common App
-- requirements can be tracked the same way later, with the same resolver.
--
-- WHY THIS CAN SHIP (MOSTLY) EMPTY: like college_academic_requirements, this
-- stores the ARCHITECTURE and only VERIFIED data. A college with no row for a
-- (kind, cycle) resolves to `unknown` — "needs verification" — NEVER to
-- "not required". We never tell a student a section is unnecessary unless that
-- has been verified against an authoritative source. Requirements genuinely
-- change between cycles, so every row is scoped to one application_cycle.
--
-- Public reference data: anon + authenticated may SELECT; all writes go through
-- the service role (ingestion / admin verification), matching every other
-- college_* reference table. Never feeds the AppGap Score or chancing engine.

create table if not exists public.college_common_app_requirements (
  id                uuid primary key default gen_random_uuid(),
  college_id        uuid not null references public.colleges(id) on delete cascade,

  -- WHICH Common App requirement this row describes. Extensible: today only
  -- 'courses_and_grades', but new kinds (e.g. a future optional section) slot in
  -- here and are picked up by the generic resolver without a schema change.
  requirement_kind  text not null default 'courses_and_grades'
                      check (requirement_kind in ('courses_and_grades')),

  -- The cycle this requirement was verified for (e.g. '2026-2027'). Requirements
  -- change between cycles, so the resolver only trusts a row for the active cycle.
  application_cycle text not null,

  -- The verified status. 'unknown' is explicit so a human can record "we looked
  -- and could not determine it" distinctly from the absence of any row (also
  -- unknown). The resolver treats a MISSING row as 'unknown' too.
  status            text not null
                      check (status in ('required', 'not_required', 'conditional', 'unknown')),

  -- For 'conditional' (or any status needing nuance): the human-readable rule and
  -- any exceptions (e.g. "required only for homeschooled applicants").
  conditions        text,

  -- Provenance quartet — identical convention to the other college_* tables. A
  -- row is only ever surfaced to users when verified_at is not null.
  source_url        text,
  source_date       date,
  verified_at       timestamptz,
  verified_by       text,
  notes             text,

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  -- One row per (college, kind, cycle). Re-verification updates in place.
  unique (college_id, requirement_kind, application_cycle)
);

create index if not exists college_common_app_requirements_college_id_idx
  on public.college_common_app_requirements (college_id);
create index if not exists college_common_app_requirements_lookup_idx
  on public.college_common_app_requirements
  (requirement_kind, application_cycle, college_id);

alter table public.college_common_app_requirements enable row level security;

-- Public reference data: read-only to end users; writes only via the service
-- role (which bypasses RLS). No insert/update/delete policies — same pattern as
-- college_academic_requirements and the other college_* reference tables.
create policy "college_common_app_requirements_select_anon"
  on public.college_common_app_requirements
  for select to anon
  using (true);

create policy "college_common_app_requirements_select_auth"
  on public.college_common_app_requirements
  for select to authenticated
  using (true);
