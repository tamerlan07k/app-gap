"use server";

import { z } from "zod";
import type { CommonAppDataKey } from "~/lib/common-app/sections";
import { createClient } from "~/lib/supabase/server";

// Server-side persistence for the Common App workspace, scoped to the current
// user (RLS + explicit user_id filter). The form is one owner-scoped row
// (common_app_forms, unique per user) with a JSONB column per section. Section
// saves are the autosave path, so they deliberately do NOT revalidate — the
// client holds the authoritative values while the student types.
//
// Activities are NOT written here: the Activities & Experiences section reads
// and edits the canonical `activities` table through the existing editor.

type Err = { ok: false; error: string };
type Result = { ok: true } | Err;

const DATA_KEYS: readonly CommonAppDataKey[] = [
  "profile",
  "family",
  "education",
  "testing",
  "writing",
  "courses_grades",
];

// A section blob: field id → stringified value. Bounded so a malformed client
// can't write unbounded data; the per-field limits are enforced in the UI. The
// cap is generous (20k) because one value can be a JSON array — the Courses &
// Grades section serializes all of a student's courses into a single "entries"
// string.
const sectionValuesSchema = z.record(
  z.string().max(100),
  z.string().max(20000),
);

async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

/**
 * Save one section's answers. Upserts the single common_app_forms row on
 * user_id, writing only the target section column (others are untouched on
 * update). Ensures a profiles row exists first to satisfy the FK, mirroring the
 * other workspaces' create paths.
 */
export async function saveSection(
  dataKey: CommonAppDataKey,
  rawValues: Record<string, string>,
): Promise<Result> {
  if (!DATA_KEYS.includes(dataKey)) {
    return { ok: false, error: "Unknown section." };
  }
  const parsed = sectionValuesSchema.safeParse(rawValues);
  if (!parsed.success) {
    return { ok: false, error: "Those answers couldn't be saved." };
  }

  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Not signed in." };

  // FK requirement: ensure a profile row exists (mirrors createStatement).
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
  if (profileError) return { ok: false, error: profileError.message };

  const { error } = await supabase.from("common_app_forms").upsert(
    {
      user_id: userId,
      [dataKey]: parsed.data,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) return { ok: false, error: error.message };

  // No revalidate: autosave path, client state is authoritative.
  return { ok: true };
}
