-- Rec Letters — the editable résumé DOCUMENT for a recommender.
--
-- Until now the résumé's structured body was rendered live from the student's
-- profile/activities/awards, and only the AI prose (resume_summary/_note) was
-- stored. To let students edit EVERYTHING on the paper (all fields, reorder and
-- add/remove items), we snapshot the whole résumé into an editable JSON document
-- the first time they save edits. When resume_doc is present it is the source of
-- truth for that résumé; when null, the résumé is still built live from the packet
-- (so un-customized résumés keep reflecting profile changes). Regenerating the
-- résumé clears it back to null.
--
-- A single nullable, additive JSONB column on the already-RLS'd, owner-scoped
-- recommenders table, so the existing recommenders_* policies and table GRANT cover
-- it — no new policy, index, or grant required. Shape is validated in app code.

alter table public.recommenders
  add column if not exists resume_doc jsonb;
