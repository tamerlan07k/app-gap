import type { SupabaseClient, User } from "@supabase/supabase-js";
import { applicationNarrativeSchema } from "~/lib/ai/schema";
import { getFirstName, getLastName } from "~/lib/user";
import type {
  PacketActivity,
  PacketAward,
  PacketCollege,
  PacketCourse,
  RecommenderPacket,
} from "./types";

// Compiles the read-only "recommender packet" (brag sheet) from the student's
// EXISTING AppGap data — profile, activities, awards, coursework, the diagnostic
// narrative, and the personal statement. Nothing here is new data the student has
// to re-enter, and nothing is invented: if a piece is missing, the packet simply
// omits it. This is both what the student shares with a teacher and the grounding
// context for the AI request-email draft.

// Keywords that mark an intended major as engineering / computer-science leaning.
// Used only to surface the "get a math/science letter" guidance — never to gate
// anything. Word-boundary matched to avoid false hits (e.g. "management").
const ENGINEERING_PATTERNS = [
  /\bengineer/i,
  /\bengineering\b/i,
  /\bcomputer science\b/i,
  /\bcomp sci\b/i,
  /\bsoftware\b/i,
  /\brobotics\b/i,
  /\bmechatronics\b/i,
  /\baerospace\b/i,
  /\bmechanical\b/i,
  /\belectrical\b/i,
  /\bcivil engineering\b/i,
  /\bchemical engineering\b/i,
];

// Trim trailing zeros from a GPA-like number: 3.90 → "3.9", 92.00 → "92".
function trimNum(n: number): string {
  return Number.parseFloat(n.toFixed(2)).toString();
}

// Build a human GPA string for the résumé. Prefers the native-scale entry the
// student actually typed (e.g. "92 / 100", "3.9 / 4"), falling back to the
// canonical 4.0 value. Returns null when no GPA is on file.
function formatGpa(
  gpaValue: number | null,
  gpaScale: string | null,
  gpaWeighted: boolean | null,
  unweighted: number | null,
): string | null {
  if (gpaValue != null && gpaScale && gpaScale !== "none") {
    const scale = gpaScale === "4" ? "4.0" : gpaScale;
    return `${trimNum(gpaValue)} / ${scale}${gpaWeighted ? " (weighted)" : ""}`;
  }
  if (unweighted != null) return `${trimNum(unweighted)} / 4.0`;
  return null;
}

export function looksEngineering(
  ...fields: (string | null | undefined)[]
): boolean {
  const text = fields.filter(Boolean).join(" ");
  if (!text.trim()) return false;
  // "CS" only counts as a standalone token (avoid matching inside other words).
  if (/\bcs\b/i.test(text)) return true;
  return ENGINEERING_PATTERNS.some((re) => re.test(text));
}

export async function loadRecommenderPacket(
  client: SupabaseClient,
  user: User,
): Promise<RecommenderPacket> {
  const userId = user.id;

  const [
    profileRes,
    activitiesRes,
    awardsRes,
    coursesRes,
    analysisRes,
    savedRes,
    psRes,
  ] = await Promise.all([
    client
      .from("profiles")
      .select(
        "grade_level, intended_major, major_category, specific_major, career_interest, high_school, sat_score, act_score, unweighted_gpa, gpa_value, gpa_scale, gpa_weighted",
      )
      .eq("id", userId)
      .maybeSingle(),
    client
      .from("activities")
      .select(
        "name, leadership_role, category, description, grades, meaningfulness, sort_order",
      )
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    client
      .from("awards")
      .select("name, level, grade, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    client
      .from("courses")
      .select("name, type, grade_level, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    client
      .from("ai_analyses")
      .select("analysis, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from("user_colleges")
      .select("college_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    client
      .from("personal_statements")
      .select("title, finalized_at")
      .eq("user_id", userId)
      .not("finalized_at", "is", null)
      .order("finalized_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const profile = (profileRes.data ?? null) as {
    grade_level: string | null;
    intended_major: string | null;
    major_category: string | null;
    specific_major: string | null;
    career_interest: string | null;
    high_school: string | null;
    sat_score: number | null;
    act_score: number | null;
    unweighted_gpa: number | null;
    gpa_value: number | null;
    gpa_scale: string | null;
    gpa_weighted: boolean | null;
  } | null;

  const lastName = getLastName(user);
  const studentName = [getFirstName(user), lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  const intendedMajor =
    profile?.intended_major ||
    profile?.specific_major ||
    profile?.major_category ||
    null;

  const engineeringLeaning = looksEngineering(
    profile?.intended_major,
    profile?.specific_major,
    profile?.major_category,
    profile?.career_interest,
  );

  // Target colleges — names resolved from the public reference table by id.
  const savedIds = ((savedRes.data ?? []) as { college_id: string }[]).map(
    (r) => r.college_id,
  );
  let targetColleges: PacketCollege[] = [];
  if (savedIds.length > 0) {
    const { data: collegeRows } = await client
      .from("colleges")
      .select("id, canonical_name, slug")
      .in("id", savedIds);
    const byId = new Map(
      (
        (collegeRows ?? []) as {
          id: string;
          canonical_name: string;
          slug: string | null;
        }[]
      ).map((c) => [c.id, c]),
    );
    // Preserve the saved order.
    targetColleges = savedIds
      .map((id) => byId.get(id))
      .filter(
        (c): c is { id: string; canonical_name: string; slug: string | null } =>
          Boolean(c),
      )
      .map((c) => ({ name: c.canonical_name, slug: c.slug }));
  }

  const activities: PacketActivity[] = (
    (activitiesRes.data ?? []) as Array<{
      name: string;
      leadership_role: string | null;
      category: string | null;
      description: string | null;
      grades: string[] | null;
    }>
  )
    .filter((a) => a.name?.trim())
    .map((a) => ({
      name: a.name.trim(),
      role: (a.leadership_role ?? "").trim(),
      category: (a.category ?? "").trim(),
      description: (a.description ?? "").trim(),
      grades: a.grades ?? [],
    }));

  const awards: PacketAward[] = (
    (awardsRes.data ?? []) as Array<{
      name: string;
      level: string | null;
      grade: string | null;
    }>
  )
    .filter((a) => a.name?.trim())
    .map((a) => ({
      name: a.name.trim(),
      level: (a.level ?? "").trim(),
      grade: (a.grade ?? "").trim(),
    }));

  const coursework: PacketCourse[] = (
    (coursesRes.data ?? []) as Array<{
      name: string;
      type: string | null;
      grade_level: string | null;
    }>
  )
    .filter((c) => c.name?.trim())
    .map((c) => ({
      name: c.name.trim(),
      type: (c.type ?? "").trim(),
      gradeLevel: (c.grade_level ?? "").trim(),
    }));

  // Standout quality from the most recent diagnostic, parsed defensively.
  let standoutQuality: string | null = null;
  const analysisBlob = (analysisRes.data as { analysis: unknown } | null)
    ?.analysis;
  if (analysisBlob && typeof analysisBlob === "object") {
    const narrativeRaw = (analysisBlob as { applicationNarrative?: unknown })
      .applicationNarrative;
    const parsed = applicationNarrativeSchema.safeParse(narrativeRaw);
    if (parsed.success && parsed.data.standoutQuality.trim()) {
      standoutQuality = parsed.data.standoutQuality.trim();
    }
  }

  const personalStatementTheme =
    (psRes.data as { title: string | null } | null)?.title?.trim() || null;

  return {
    studentName: studentName || getFirstName(user),
    gradeLevel: profile?.grade_level ?? null,
    highSchool: profile?.high_school?.trim() || null,
    satScore: profile?.sat_score ?? null,
    actScore: profile?.act_score ?? null,
    gpa: formatGpa(
      profile?.gpa_value ?? null,
      profile?.gpa_scale ?? null,
      profile?.gpa_weighted ?? null,
      profile?.unweighted_gpa ?? null,
    ),
    intendedMajor,
    engineeringLeaning,
    targetColleges,
    activities,
    awards,
    coursework,
    standoutQuality,
    personalStatementTheme,
  };
}
