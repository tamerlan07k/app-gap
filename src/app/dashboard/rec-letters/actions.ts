"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseResumeDoc } from "~/lib/rec-letters/resume-doc";
import {
  GRADE_LEVELS,
  RECOMMENDER_STATUSES,
  RELATIONSHIP_KINDS,
  SUBJECT_CATEGORIES,
} from "~/lib/rec-letters/types";
import { createClient } from "~/lib/supabase/server";

// Server-side CRUD for recommenders, scoped to the current user (RLS + explicit
// user_id filter), mirroring the activities actions. The metered AI email draft
// lives in its own API route (src/app/api/rec-letters/email); these actions cover
// the free operations — managing the list and saving edits to a draft.

type ActionResult = { ok: boolean; error?: string };

const ROUTE = "/dashboard/rec-letters";

const recommenderInputSchema = z.object({
  name: z.string().trim().min(1, "A name is required.").max(120),
  subject: z.string().trim().max(120).default(""),
  subjectCategory: z.enum(SUBJECT_CATEGORIES).or(z.literal("")).default(""),
  relationship: z.enum(RELATIONSHIP_KINDS).default("teacher"),
  grades: z.array(z.enum(GRADE_LEVELS)).max(4).default([]),
  knownContext: z.string().trim().max(500).default(""),
  email: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Enter a valid email address.",
    })
    .default(""),
  status: z.enum(RECOMMENDER_STATUSES).default("considering"),
});

export type RecommenderInput = z.input<typeof recommenderInputSchema>;

async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

function toRow(input: z.infer<typeof recommenderInputSchema>) {
  return {
    name: input.name,
    subject: input.subject,
    subject_category: input.subjectCategory,
    relationship: input.relationship,
    grades: input.grades,
    known_context: input.knownContext,
    email: input.email,
    status: input.status,
  };
}

export async function addRecommender(
  raw: RecommenderInput,
): Promise<ActionResult> {
  const parsed = recommenderInputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recommender.",
    };
  }
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  // Ensure a profile row exists (FK requirement), matching the activities action.
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
  if (profileError) return { ok: false, error: profileError.message };

  const { data: last } = await supabase
    .from("recommenders")
    .select("sort_order")
    .eq("user_id", userId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextSort = ((last?.sort_order as number | null) ?? -1) + 1;

  const { error } = await supabase
    .from("recommenders")
    .insert({ user_id: userId, sort_order: nextSort, ...toRow(parsed.data) });
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}

export async function updateRecommender(
  id: string,
  raw: RecommenderInput,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Missing recommender." };
  const parsed = recommenderInputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recommender.",
    };
  }
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  const { error } = await supabase
    .from("recommenders")
    .update({ ...toRow(parsed.data), updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}

export async function deleteRecommender(id: string): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Missing recommender." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  const { error } = await supabase
    .from("recommenders")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}

const statusSchema = z.enum(RECOMMENDER_STATUSES);

export async function setRecommenderStatus(
  id: string,
  status: string,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Missing recommender." };
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Invalid status." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  const { error } = await supabase
    .from("recommenders")
    .update({ status: parsed.data, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}

const reflectionsSchema = z.object({
  chose: z.string().trim().max(1500).default(""),
  moment: z.string().trim().max(1500).default(""),
  meaning: z.string().trim().max(1500).default(""),
  highlight: z.string().trim().max(1500).default(""),
  other: z.string().trim().max(1500).default(""),
});

export type ReflectionsInput = z.input<typeof reflectionsSchema>;

// Persist the student's reflection answers for a recommender (free — no AI). These
// ground the résumé generation; they're stored as the recommenders.reflections
// JSONB, dropping empty answers so the blob stays clean.
export async function saveReflections(
  id: string,
  raw: ReflectionsInput,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Missing recommender." };
  const parsed = reflectionsSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Couldn't save your answers." };
  }
  const reflections = Object.fromEntries(
    Object.entries(parsed.data).filter(([, v]) => v.trim()),
  );
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  const { error } = await supabase
    .from("recommenders")
    .update({ reflections, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}

// Persist the student's edits to a generated draft (free — no AI). Saving a draft
// never meters; only generating one does (the API route).
export async function saveEmailDraft(
  id: string,
  subject: string,
  body: string,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Missing recommender." };
  const cleanSubject = subject.trim().slice(0, 160);
  const cleanBody = body.trim();
  if (!cleanBody) return { ok: false, error: "The draft is empty." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  const { error } = await supabase
    .from("recommenders")
    .update({
      email_subject: cleanSubject,
      email_body: cleanBody,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}

// Persist the student's edits to the generated résumé prose (free — no AI), so
// they can make the summary/note sound exactly like them before exporting.
export async function saveResumeText(
  id: string,
  summary: string,
  note: string,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Missing recommender." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  const { error } = await supabase
    .from("recommenders")
    .update({
      resume_summary: summary.trim(),
      resume_note: note.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}

// Persist the student's fully edited résumé DOCUMENT (free — no AI): every field,
// reordering, and added/removed items. Normalized server-side into a clean shape
// before storing as the recommenders.resume_doc JSONB. We also keep the flat
// resume_summary/_note columns in step so other consumers stay consistent.
export async function saveResumeDoc(
  id: string,
  rawDoc: unknown,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Missing recommender." };
  const doc = parseResumeDoc(rawDoc);
  if (!doc) return { ok: false, error: "Couldn't save your résumé." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  const { error } = await supabase
    .from("recommenders")
    .update({
      resume_doc: doc,
      resume_summary: doc.summary.trim(),
      resume_note: doc.note.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(ROUTE);
  return { ok: true };
}
