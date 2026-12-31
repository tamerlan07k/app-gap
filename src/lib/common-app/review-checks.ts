// Deterministic (no-AI) Common App checks + readiness summary.
//
// These run instantly and for free, both client-side (live) and server-side
// (folded into Gappy's review). They own the things code can judge RELIABLY —
// completeness of required fields, a handful of high-precision consistency/format
// checks, and the college Courses & Grades requirement roll-up — so the AI is
// left to judge only what it's actually good at (clarity, presentation,
// strategy, nuanced consistency) and "error vs suggestion" stays trustworthy.

import type { ReviewComment } from "~/lib/ai/common-app/review-schema";
import { cycleConfig } from "./cycle";
import { formSectionCompletion, stableHash } from "./form";
import { getSections } from "./sections";
import type { ReviewContext } from "./types";

/**
 * The exact application content a Gappy review sees, as a stable object. Hashing
 * this pins a stored review to the version it reviewed: if any reviewed content
 * changes, the recomputed hash differs and the review is shown as out of date.
 * Computed identically on client and server so the staleness check is reliable.
 */
export function reviewSnapshot(ctx: ReviewContext): unknown {
  return {
    cycle: ctx.cycleId,
    form: ctx.form,
    activities: ctx.activities.map((a) => ({
      name: a.name,
      role: a.leadershipRole,
      category: a.category,
      description: a.description,
    })),
    essay: ctx.essay ? ctx.essay.content : null,
    additionalInfo: ctx.additionalInfo,
    colleges: ctx.colleges.map((c) => ({ id: c.collegeId, status: c.status })),
  };
}

/** The hash of the reviewable snapshot (see reviewSnapshot). */
export function reviewHash(ctx: ReviewContext): string {
  return stableHash(reviewSnapshot(ctx));
}

export interface SectionStatus {
  slug: string;
  label: string;
  kind: string;
  complete: boolean;
  started: boolean;
  /** Short human note on what's missing (for the readiness list). */
  note: string;
}

export interface ReadinessSummary {
  sections: SectionStatus[];
  completeSections: number;
  totalSections: number;
  /** Colleges on the list that REQUIRE Courses & Grades (verified). */
  requiresCoursesGrades: number;
  /** Colleges whose Courses & Grades requirement is unknown / unverified. */
  unverifiedCoursesGrades: number;
  /** Deterministic blocking problems (required fields missing, etc.). */
  deterministicErrors: number;
}

function hasText(v: string | undefined): boolean {
  return typeof v === "string" && v.trim().length > 0;
}

/**
 * Does any college on the list require Courses & Grades? Returns the roll-up used
 * by the C&G section + readiness. "unknown" is counted separately — never folded
 * into "not required".
 */
export function coursesGradesRollup(ctx: ReviewContext): {
  anyRequired: boolean;
  requiredCount: number;
  unknownCount: number;
  conditionalCount: number;
} {
  let requiredCount = 0;
  let unknownCount = 0;
  let conditionalCount = 0;
  for (const c of ctx.colleges) {
    if (c.status === "required") requiredCount += 1;
    else if (c.status === "conditional") conditionalCount += 1;
    else if (c.status === "unknown") unknownCount += 1;
  }
  return {
    anyRequired: requiredCount > 0 || conditionalCount > 0,
    requiredCount,
    unknownCount,
    conditionalCount,
  };
}

/** Are there Courses & Grades entries recorded? */
function hasCoursesGradesEntries(ctx: ReviewContext): boolean {
  const cg = ctx.form.courses_grades;
  // The C&G section stores a JSON-encoded entries array under "entries".
  const raw = cg.entries;
  if (!hasText(raw)) return false;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
}

/** Per-section status for the readiness screen + section rail badges. */
export function sectionStatuses(ctx: ReviewContext): SectionStatus[] {
  const cycle = cycleConfig(ctx.cycleId);
  const sections = getSections(cycle);
  const cg = coursesGradesRollup(ctx);

  return sections.map((section) => {
    if (section.kind === "form" && section.dataKey) {
      const c = formSectionCompletion(section, ctx.form[section.dataKey]);
      return {
        slug: section.slug,
        label: section.label,
        kind: section.kind,
        complete: c.complete,
        started: c.started,
        note: c.complete
          ? "All required fields complete"
          : `${c.missing.length} required field${c.missing.length === 1 ? "" : "s"} to complete`,
      };
    }
    if (section.kind === "activities") {
      const n = ctx.activities.length;
      return {
        slug: section.slug,
        label: section.label,
        kind: section.kind,
        complete: n >= 1,
        started: n >= 1,
        note:
          n >= 1
            ? `${n} activity${n === 1 ? "" : "s"} added`
            : "No activities yet",
      };
    }
    if (section.kind === "writing") {
      const hasEssay = !!ctx.essay && hasText(ctx.essay.content);
      const promptChosen = hasText(ctx.form.writing.personalEssayPrompt);
      const complete = hasEssay && promptChosen;
      return {
        slug: section.slug,
        label: section.label,
        kind: section.kind,
        complete,
        started: hasEssay || promptChosen,
        note: !hasEssay
          ? "No personal essay yet"
          : !promptChosen
            ? "Choose the essay prompt you're answering"
            : "Essay linked and prompt selected",
      };
    }
    // courses_grades
    const satisfied = !cg.anyRequired || hasCoursesGradesEntries(ctx);
    return {
      slug: section.slug,
      label: section.label,
      kind: section.kind,
      complete: satisfied,
      started: hasCoursesGradesEntries(ctx),
      note: !cg.anyRequired
        ? cg.unknownCount > 0
          ? "No confirmed requirement yet — some colleges need verification"
          : "Not required by your current college list"
        : hasCoursesGradesEntries(ctx)
          ? "Entries recorded"
          : `Required by ${cg.requiredCount + cg.conditionalCount} college${cg.requiredCount + cg.conditionalCount === 1 ? "" : "s"} — add your courses`,
    };
  });
}

/**
 * High-precision deterministic comments. Deliberately conservative: only things
 * code can be SURE about become comments, so Gappy never cries wolf.
 */
export function deterministicComments(ctx: ReviewContext): ReviewComment[] {
  const out: ReviewComment[] = [];
  const cycle = cycleConfig(ctx.cycleId);
  const sections = getSections(cycle);

  // Completeness: one comment per incomplete form section, listing the missing
  // required fields (anchored to the section).
  for (const section of sections) {
    if (section.kind !== "form" || !section.dataKey) continue;
    const c = formSectionCompletion(section, ctx.form[section.dataKey]);
    if (!c.complete) {
      const names = c.missing.map((f) => f.label).join(", ");
      out.push({
        category: "completeness",
        severity: "error",
        title: `${section.label}: ${c.missing.length} required field${c.missing.length === 1 ? "" : "s"} left`,
        detail: `Before you submit, complete: ${names}. These are required by the Common App.`,
        anchor: {
          sectionSlug: section.slug,
          fieldId: c.missing[0]?.id ?? null,
        },
      });
    }
  }

  // Activities present.
  if (ctx.activities.length === 0) {
    out.push({
      category: "completeness",
      severity: "error",
      title: "No activities added yet",
      detail:
        "The Activities & Experiences section is a core part of your application. Add at least one activity — most applicants list several.",
      anchor: { sectionSlug: "activities" },
      toolKey: "activities",
    });
  }

  // Personal essay present.
  if (!ctx.essay || !hasText(ctx.essay.content)) {
    out.push({
      category: "completeness",
      severity: "suggestion",
      title: "No personal essay linked",
      detail:
        "Your Common App needs a personal essay (250–650 words). Draft it in the AppGap Personal Statement workspace and it will appear here.",
      anchor: { sectionSlug: "writing" },
      toolKey: "personal_statement",
    });
  }

  // Email sanity (format, not just presence) — a genuine, unambiguous error.
  const email = ctx.form.profile.email;
  if (hasText(email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    out.push({
      category: "typos_grammar",
      severity: "error",
      title: "Email address looks malformed",
      detail: `"${email.trim()}" doesn't look like a valid email. Colleges contact you here, so double-check it.`,
      anchor: { sectionSlug: "profile", fieldId: "email", quote: email.trim() },
    });
  }

  // GPA value without a scale — ambiguous as written.
  const gpa = ctx.form.education.cumulativeGpa;
  const scale = ctx.form.education.gradingScale;
  if (hasText(gpa) && !hasText(scale)) {
    out.push({
      category: "consistency",
      severity: "suggestion",
      title: "GPA has no grading scale",
      detail:
        "You entered a cumulative GPA but no grading scale, so a reader can't tell if it's out of 4.0, 5.0, or 100. Set the grading scale.",
      anchor: { sectionSlug: "education", fieldId: "gradingScale" },
    });
  }

  // Reporting scores but none entered.
  const willReport = ctx.form.testing.willReportScores;
  const satTaken = ctx.form.testing.satTaken === "yes";
  const actTaken = ctx.form.testing.actTaken === "yes";
  if (willReport === "yes" && !satTaken && !actTaken) {
    out.push({
      category: "consistency",
      severity: "suggestion",
      title: "Planning to report scores, but none entered",
      detail:
        "You said you plan to report test scores, but no SAT or ACT is filled in. Add your scores, or update your reporting plan.",
      anchor: { sectionSlug: "testing" },
    });
  }

  // Courses & Grades required but empty.
  const cg = coursesGradesRollup(ctx);
  if (cg.anyRequired && !hasCoursesGradesEntries(ctx)) {
    out.push({
      category: "completeness",
      severity: "error",
      title: "Courses & Grades required but empty",
      detail: `${cg.requiredCount + cg.conditionalCount} college${cg.requiredCount + cg.conditionalCount === 1 ? "" : "s"} on your list require the Courses & Grades section. Self-report your grades 9–12 before submitting.`,
      anchor: { sectionSlug: "courses-grades" },
    });
  }

  return out;
}

/** The deterministic readiness roll-up shown on the final screen + rail. */
export function readinessSummary(ctx: ReviewContext): ReadinessSummary {
  const statuses = sectionStatuses(ctx);
  const cg = coursesGradesRollup(ctx);
  const deterministicErrors = deterministicComments(ctx).filter(
    (c) => c.severity === "error",
  ).length;
  return {
    sections: statuses,
    completeSections: statuses.filter((s) => s.complete).length,
    totalSections: statuses.length,
    requiresCoursesGrades: cg.requiredCount + cg.conditionalCount,
    unverifiedCoursesGrades: cg.unknownCount,
    deterministicErrors,
  };
}
