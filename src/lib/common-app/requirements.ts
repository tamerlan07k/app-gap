// College-specific Common App requirement resolution.
//
// Given a user's saved college list, returns each college's verified Courses &
// Grades requirement for a cycle. The honesty rule is enforced here: a college
// with no row — OR a row that hasn't been human-verified (verified_at is null) —
// resolves to "unknown" ("needs verification"), NEVER "not required". We only
// tell a student a section is unnecessary when that has been verified.
//
// Generic by `requirement_kind` so the same resolver serves future
// college-specific Common App requirements without change.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CollegeRequirementDTO, RequirementStatus } from "./types";

const VALID_STATUSES: RequirementStatus[] = [
  "required",
  "not_required",
  "conditional",
  "unknown",
];

export async function loadCollegeRequirements(
  client: SupabaseClient,
  userId: string,
  cycleId: string,
  requirementKind = "courses_and_grades",
): Promise<CollegeRequirementDTO[]> {
  // The user's saved colleges (owner-scoped via RLS), with display fields.
  const { data: userColleges } = await client
    .from("user_colleges")
    .select("college_id, colleges(id, canonical_name, slug)")
    .eq("user_id", userId);

  // The embedded relation may be typed as an array by supabase-js; normalize to
  // a single related row.
  type CollegeRel = { id: string; canonical_name: string; slug: string };
  const rows = (userColleges ?? []) as unknown as Array<{
    college_id: string;
    colleges: CollegeRel | CollegeRel[] | null;
  }>;
  if (rows.length === 0) return [];

  const collegeIds = rows.map((r) => r.college_id);

  // Verified requirements for those colleges in this cycle. Public reference
  // data (readable by anon+auth). We only trust human-verified rows.
  const { data: reqRows } = await client
    .from("college_common_app_requirements")
    .select("college_id, status, conditions, source_url, verified_at")
    .eq("requirement_kind", requirementKind)
    .eq("application_cycle", cycleId)
    .in("college_id", collegeIds);

  const byCollege = new Map<
    string,
    {
      status: string;
      conditions: string | null;
      source_url: string | null;
      verified_at: string | null;
    }
  >();
  for (const r of (reqRows ?? []) as Array<{
    college_id: string;
    status: string;
    conditions: string | null;
    source_url: string | null;
    verified_at: string | null;
  }>) {
    byCollege.set(r.college_id, r);
  }

  return rows
    .map((r) => ({
      ...r,
      college: Array.isArray(r.colleges) ? r.colleges[0] : r.colleges,
    }))
    .filter((r): r is typeof r & { college: CollegeRel } => r.college != null)
    .map((r) => {
      const college = r.college;
      const req = byCollege.get(r.college_id);
      // Unverified or absent → unknown. Only a verified, valid status is trusted.
      const verified = req?.verified_at;
      const status: RequirementStatus =
        verified && VALID_STATUSES.includes(req.status as RequirementStatus)
          ? (req.status as RequirementStatus)
          : "unknown";
      return {
        collegeId: college.id,
        name: college.canonical_name,
        slug: college.slug,
        status,
        conditions: verified ? (req?.conditions ?? null) : null,
        sourceUrl: verified ? (req?.source_url ?? null) : null,
        verifiedAt: verified ? (req?.verified_at ?? null) : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
