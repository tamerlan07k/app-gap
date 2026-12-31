// Common App application-cycle configuration.
//
// Everything that genuinely differs BETWEEN Common App cycles lives here, keyed
// by cycle, so the section schema, validation, preview, and copy all read cycle
// facts from one place instead of hardcoding this year's numbers. When a new
// cycle ships, add an entry and (if needed) bump CURRENT_CYCLE — the forms and
// preview adapt without surgery across the codebase.
//
// Sources for the 2026–2027 facts encoded below (verified Dec 2026):
//   • Common App "What's New 2026–2027" — Activities renamed "Activities and
//     Experiences" (structure/limits unchanged); Family independence age; the
//     personal essay unchanged at 7 prompts, 250–650 words.
//   • Common App Additional Information shortened to 300 words (from 650), and the
//     "Community Disruption" question replaced by a broader optional "Challenges
//     and Circumstances" box (250 words for first-year applicants), effective
//     2025–2026 and carried into 2026–2027.
//     (https://www.commonapp.org/files/Whats-New-25-26.pdf)
// These are cycle facts, not per-college data; the per-college Courses & Grades
// requirement is resolved separately (see src/lib/common-app/requirements.ts).

export const CURRENT_CYCLE = "2026-2027" as const;

export type CycleId = string;

export interface CycleConfig {
  id: CycleId;
  label: string;
  /** Personal essay word bounds (Common App Writing section). */
  personalEssayWordMin: number;
  personalEssayWordMax: number;
  /** Optional "Additional Information" word limit (300 as of 2026–2027). */
  additionalInfoWordLimit: number;
  /**
   * Optional "Challenges and Circumstances" word limit (250 for first-year
   * applicants). This box replaced the old "Community Disruption" question.
   */
  challengesWordLimit: number;
  /** Display label for the activities section (renamed for 2026–2027). */
  activitiesSectionLabel: string;
  /** Max activity entries the Common App allows. */
  maxActivities: number;
  /** Max academic-honors entries (Education section). */
  maxHonors: number;
  /** Common App activity character limits (per the official form). */
  activityLimits: {
    organizationName: number;
    positionDescription: number;
    activityDescription: number;
  };
  /**
   * Age at which a FAFSA-independent applicant may skip parent/sibling questions.
   * New for 2026–2027: independent applicants 23+ are no longer required to
   * answer them. Encoded so the Family section can relax "required" accordingly.
   */
  familyIndependenceAge: number;
}

const CYCLES: Record<string, CycleConfig> = {
  "2026-2027": {
    id: "2026-2027",
    label: "2026–2027",
    personalEssayWordMin: 250,
    personalEssayWordMax: 650,
    additionalInfoWordLimit: 300,
    challengesWordLimit: 250,
    activitiesSectionLabel: "Activities and Experiences",
    maxActivities: 10,
    maxHonors: 5,
    activityLimits: {
      organizationName: 100,
      positionDescription: 50,
      activityDescription: 150,
    },
    familyIndependenceAge: 23,
  },
};

/** Resolve a cycle config, falling back to the current cycle for unknown ids. */
export function cycleConfig(id: CycleId | null | undefined): CycleConfig {
  return (id && CYCLES[id]) || CYCLES[CURRENT_CYCLE];
}

export const SUPPORTED_CYCLES = Object.values(CYCLES);

/**
 * The disclaimer shown throughout the workspace and on the document preview. The
 * preview must never be mistaken for an official Common App document, and AppGap
 * never submits on the student's behalf.
 */
export const COMMON_APP_DISCLAIMER =
  "This is an AppGap-generated preview to help you prepare — not an official Common Application document. AppGap can't guarantee admission, independently verify your answers, or submit your application. Review everything and submit through the official Common App.";
