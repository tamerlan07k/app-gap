-- Rec Letters — per-recommender reflection answers and the generated résumé.
--
-- Adds columns to the existing public.recommenders table:
--   reflections          — the student's short-answer answers (why they chose
--                          this recommender, a specific moment, what it meant, …)
--                          kept as JSONB so the question set can evolve without a
--                          migration; validated in app code on read/write.
--   resume_summary/_note — the AI-generated, human-toned résumé prose for THIS
--                          recommender (a professional summary + a short note to
--                          the recommender). The structured résumé body (education,
--                          activities, awards, coursework) is rendered live from the
--                          packet at export time, so only the generated prose is
--                          stored here. Null until the student generates it.
--   resume_generated_at/_model — audit/cost accounting for the generation.
--
-- All columns are nullable/defaulted and additive, so existing rows are
-- unaffected. They are plain columns on an already-RLS'd, owner-scoped table, so
-- the existing recommenders_* policies and the table GRANT cover them — no new
-- policy, index, or grant is required.

alter table public.recommenders
  add column if not exists reflections         jsonb not null default '{}'::jsonb,
  add column if not exists resume_summary       text,
  add column if not exists resume_note          text,
  add column if not exists resume_generated_at  timestamptz,
  add column if not exists resume_model         text;
