import type { SupabaseClient } from "@supabase/supabase-js";
import { CURRENT_CYCLE } from "./cycle";
import { parseForm } from "./form";
import { loadCollegeRequirements } from "./requirements";
import type { ActivityDTO, EssayDTO, ReviewContext } from "./types";

// Shared server loader that assembles the full ReviewContext (the form + the
// read-only context: activities, essay, additional info, and the college
// requirement roll-up). Both the workspace page (user/RLS client) and the review
// API route (service-role client) call this so what Gappy reviews is exactly
// what the preview shows — no drift between the two code paths.

function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export async function loadReviewContext(
  client: SupabaseClient,
  userId: string,
): Promise<ReviewContext> {
  const [profileRes, formRes, activitiesRes, statementsRes, colleges] =
    await Promise.all([
      client
        .from("profiles")
        .select("additional_context, personal_statement_draft")
        .eq("id", userId)
        .maybeSingle(),
      client
        .from("common_app_forms")
        .select(
          "application_cycle, profile, family, education, testing, writing, courses_grades",
        )
        .eq("user_id", userId)
        .maybeSingle(),
      client
        .from("activities")
        .select(
          "id, name, category, grades, leadership_role, description, hours_per_week, weeks_per_year, sort_order",
        )
        .eq("user_id", userId)
        .order("sort_order"),
      client
        .from("personal_statements")
        .select("title, finalized_content, finalized_at, finalized_word_count")
        .eq("user_id", userId)
        .not("finalized_at", "is", null)
        .order("finalized_at", { ascending: false })
        .limit(1),
      loadCollegeRequirements(client, userId, CURRENT_CYCLE),
    ]);

  const formRow = (formRes.data as Record<string, unknown> | null) ?? null;
  const cycleId =
    (formRow?.application_cycle as string | undefined) ?? CURRENT_CYCLE;
  const form = parseForm(formRow);

  const activities: ActivityDTO[] = (
    (activitiesRes.data ?? []) as Array<{
      id: string;
      name: string;
      category: string;
      grades: string[] | null;
      leadership_role: string | null;
      description: string | null;
      hours_per_week: number | null;
      weeks_per_year: number | null;
    }>
  ).map((a) => ({
    id: a.id,
    name: a.name,
    category: a.category,
    grades: a.grades ?? [],
    leadershipRole: a.leadership_role ?? "",
    description: a.description ?? "",
    hoursPerWeek: a.hours_per_week,
    weeksPerYear: a.weeks_per_year,
  }));

  const profile = profileRes.data as {
    additional_context?: string | null;
    personal_statement_draft?: string | null;
  } | null;

  const finalized = (statementsRes.data ?? [])[0] as
    | {
        title: string;
        finalized_content: string | null;
        finalized_word_count: number | null;
      }
    | undefined;
  const draft = profile?.personal_statement_draft ?? "";

  let essay: EssayDTO | null = null;
  if (finalized?.finalized_content?.trim()) {
    essay = {
      finalized: true,
      title: finalized.title || "Personal statement",
      content: finalized.finalized_content,
      wordCount:
        finalized.finalized_word_count ??
        countWords(finalized.finalized_content),
    };
  } else if (draft.trim()) {
    essay = {
      finalized: false,
      title: "Personal statement (draft)",
      content: draft,
      wordCount: countWords(draft),
    };
  }

  return {
    cycleId,
    form,
    activities,
    essay,
    additionalInfo: profile?.additional_context ?? "",
    colleges,
  };
}
