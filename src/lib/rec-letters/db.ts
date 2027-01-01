import type { SupabaseClient } from "@supabase/supabase-js";
import { parseResumeDoc } from "./resume-doc";
import {
  GRADE_LEVELS,
  type GradeLevel,
  RECOMMENDER_STATUSES,
  RELATIONSHIP_KINDS,
  type Recommender,
  type RecommenderStatus,
  type ReflectionAnswers,
  type ReflectionKey,
  type RelationshipKind,
  SUBJECT_CATEGORIES,
  type SubjectCategory,
} from "./types";

const REFLECTION_KEYS: ReflectionKey[] = [
  "chose",
  "moment",
  "meaning",
  "highlight",
  "other",
];

// Shared server helpers for the recommenders table — the row↔DTO mapping and the
// owner-scoped loader. Used by both the workspace page (user/RLS client) and the
// email API route (service-role client) so there is one definition of the shape.

// The raw DB columns (snake_case) that both callers select.
export const RECOMMENDER_COLUMNS =
  "id, name, subject, subject_category, relationship, grades, known_context, email, status, email_subject, email_body, email_generated_at, email_model, reflections, resume_summary, resume_note, resume_generated_at, resume_model, resume_doc, sort_order";

type RecommenderRow = {
  id: string;
  name: string | null;
  subject: string | null;
  subject_category: string | null;
  relationship: string | null;
  grades: string[] | null;
  known_context: string | null;
  email: string | null;
  status: string | null;
  email_subject: string | null;
  email_body: string | null;
  email_generated_at: string | null;
  email_model: string | null;
  reflections: Record<string, unknown> | null;
  resume_summary: string | null;
  resume_note: string | null;
  resume_generated_at: string | null;
  resume_model: string | null;
  resume_doc: unknown;
  sort_order: number | null;
};

function asReflections(v: Record<string, unknown> | null): ReflectionAnswers {
  const out: ReflectionAnswers = {};
  if (!v || typeof v !== "object") return out;
  for (const key of REFLECTION_KEYS) {
    const val = v[key];
    if (typeof val === "string" && val.trim()) out[key] = val;
  }
  return out;
}

function asSubjectCategory(v: string | null): SubjectCategory | "" {
  return v && (SUBJECT_CATEGORIES as string[]).includes(v)
    ? (v as SubjectCategory)
    : "";
}

function asRelationship(v: string | null): RelationshipKind {
  return v && (RELATIONSHIP_KINDS as string[]).includes(v)
    ? (v as RelationshipKind)
    : "teacher";
}

function asStatus(v: string | null): RecommenderStatus {
  return v && (RECOMMENDER_STATUSES as string[]).includes(v)
    ? (v as RecommenderStatus)
    : "considering";
}

function asGrades(v: string[] | null): GradeLevel[] {
  return (v ?? []).filter((g): g is GradeLevel =>
    (GRADE_LEVELS as string[]).includes(g),
  );
}

export function rowToRecommender(row: RecommenderRow): Recommender {
  const draftBody = row.email_body?.trim();
  const resumeSummary = row.resume_summary?.trim();
  const resumeNote = row.resume_note?.trim();
  return {
    id: row.id,
    name: row.name ?? "",
    subject: row.subject ?? "",
    subjectCategory: asSubjectCategory(row.subject_category),
    relationship: asRelationship(row.relationship),
    grades: asGrades(row.grades),
    knownContext: row.known_context ?? "",
    email: row.email ?? "",
    status: asStatus(row.status),
    email_draft: draftBody
      ? {
          subject: row.email_subject ?? "",
          body: draftBody,
          generatedAt: row.email_generated_at ?? "",
          model: row.email_model ?? null,
        }
      : null,
    reflections: asReflections(row.reflections),
    resume:
      resumeSummary || resumeNote
        ? {
            summary: resumeSummary ?? "",
            note: resumeNote ?? "",
            generatedAt: row.resume_generated_at ?? "",
            model: row.resume_model ?? null,
          }
        : null,
    resumeDoc: parseResumeDoc(row.resume_doc),
    sortOrder: row.sort_order ?? 0,
  };
}

export async function loadRecommenders(
  client: SupabaseClient,
  userId: string,
): Promise<Recommender[]> {
  const { data } = await client
    .from("recommenders")
    .select(RECOMMENDER_COLUMNS)
    .eq("user_id", userId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  return ((data ?? []) as RecommenderRow[]).map(rowToRecommender);
}
