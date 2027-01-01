-- Onboarding: the student's high-school NAME (free text), shown on the recommender
-- résumé. The existing `school_type` column captures the category (public/private/
-- …); this stores what the school is actually called.
--
-- A plain, nullable, additive scalar column on the already-RLS'd, owner-scoped
-- profiles table, so the existing profiles_* policies cover it and no new policy,
-- index, or grant is required. Existing rows are unaffected (null until the student
-- fills it in, which they can now do from onboarding or the profile editor).

alter table public.profiles
  add column if not exists high_school text;
