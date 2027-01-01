// Rec Letters — shared domain types. The single source of truth for the subject
// buckets, relationship kinds, grade levels, and the DTOs the workspace passes
// between server and client. Kept free of React and Supabase imports so both the
// server loaders and the client components (and the deterministic Gappy comment
// engine + its tests) can depend on it.

// ─── Enumerations ─────────────────────────────────────────────────────────────

/** A normalized subject bucket. Drives Gappy's subject-diversity / STEM coaching. */
export type SubjectCategory =
  | "math"
  | "science"
  | "english"
  | "social_studies"
  | "world_language"
  | "arts"
  | "cte"
  | "other";

export const SUBJECT_CATEGORIES: SubjectCategory[] = [
  "math",
  "science",
  "english",
  "social_studies",
  "world_language",
  "arts",
  "cte",
  "other",
];

export const SUBJECT_CATEGORY_LABELS: Record<SubjectCategory, string> = {
  math: "Math",
  science: "Science",
  english: "English",
  social_studies: "Social studies / history",
  world_language: "World language",
  arts: "Arts",
  cte: "Career / technical",
  other: "Other",
};

/**
 * The "core academic" subjects admissions offices most want a teacher letter
 * from. English, math, science, social studies, and world language are the five
 * academic cores on the Common App course list; arts/CTE are valuable but usually
 * secondary for a teacher recommendation.
 */
export const CORE_SUBJECTS: SubjectCategory[] = [
  "math",
  "science",
  "english",
  "social_studies",
  "world_language",
];

/** Subjects that count as STEM for an engineering/CS-leaning applicant. */
export const STEM_SUBJECTS: SubjectCategory[] = ["math", "science"];

/** How the student knows a recommender. */
export type RelationshipKind =
  | "teacher"
  | "counselor"
  | "coach"
  | "mentor"
  | "employer"
  | "other";

export const RELATIONSHIP_KINDS: RelationshipKind[] = [
  "teacher",
  "counselor",
  "coach",
  "mentor",
  "employer",
  "other",
];

export const RELATIONSHIP_LABELS: Record<RelationshipKind, string> = {
  teacher: "Teacher",
  counselor: "Counselor",
  coach: "Coach",
  mentor: "Mentor",
  employer: "Employer / supervisor",
  other: "Other",
};

/** Grade levels a recommender may have taught the student. */
export type GradeLevel = "9" | "10" | "11" | "12";

export const GRADE_LEVELS: GradeLevel[] = ["9", "10", "11", "12"];

/** Where the ask stands. */
export type RecommenderStatus =
  | "considering"
  | "asked"
  | "confirmed"
  | "submitted";

export const RECOMMENDER_STATUSES: RecommenderStatus[] = [
  "considering",
  "asked",
  "confirmed",
  "submitted",
];

export const STATUS_LABELS: Record<RecommenderStatus, string> = {
  considering: "Considering",
  asked: "Asked",
  confirmed: "Confirmed",
  submitted: "Submitted",
};

// ─── DTOs ─────────────────────────────────────────────────────────────────────

/** One recommender, as the client workspace sees it (camelCase). */
export type Recommender = {
  id: string;
  name: string;
  subject: string;
  subjectCategory: SubjectCategory | "";
  relationship: RelationshipKind;
  grades: GradeLevel[];
  knownContext: string;
  email: string;
  status: RecommenderStatus;
  /** The generated request-email draft, or null if none generated yet. */
  email_draft: RecommenderEmailDraft | null;
  /** The student's reflection answers for this recommender. */
  reflections: ReflectionAnswers;
  /** The generated résumé prose for this recommender, or null if none yet. */
  resume: RecommenderResume | null;
  /** The student's edited résumé document, or null if they haven't customized it. */
  resumeDoc: ResumeDoc | null;
  sortOrder: number;
};

export type RecommenderEmailDraft = {
  subject: string;
  body: string;
  generatedAt: string;
  model: string | null;
};

export type RecommenderResume = {
  /** Professional summary paragraph. */
  summary: string;
  /** A short, personal note to this recommender (from the reflections). */
  note: string;
  generatedAt: string;
  model: string | null;
};

// ─── Reflection questions ──────────────────────────────────────────────────────
//
// The short-answer prompts a student fills in for each recommender. Their answers
// ground the résumé's note and let the summary reflect what the student actually
// values about the relationship. The `key`s are the JSONB keys stored in
// recommenders.reflections; the set can grow without a migration.

export type ReflectionKey =
  | "chose"
  | "moment"
  | "meaning"
  | "highlight"
  | "other";

export type ReflectionAnswers = Partial<Record<ReflectionKey, string>>;

export type ReflectionQuestion = {
  key: ReflectionKey;
  label: string;
  placeholder: string;
  /** Required answers gate résumé generation. */
  required: boolean;
  rows: number;
};

export const REFLECTION_QUESTIONS: ReflectionQuestion[] = [
  {
    key: "chose",
    label: "Why did you choose this teacher?",
    placeholder:
      "What is it about them, or your time in their class, that makes them a good person to write for you?",
    required: true,
    rows: 3,
  },
  {
    key: "moment",
    label: "Describe one specific moment from the class.",
    placeholder:
      "A project, a discussion, a problem you got stuck on, a time you spoke up — something they'd remember.",
    required: true,
    rows: 3,
  },
  {
    key: "meaning",
    label: "What did that moment mean to you?",
    placeholder: "What did you learn, or how did you grow from it?",
    required: true,
    rows: 3,
  },
  {
    key: "highlight",
    label: "What would you most want them to highlight? (optional)",
    placeholder:
      "A strength, a quality, or a story you hope shows up in the letter.",
    required: false,
    rows: 2,
  },
  {
    key: "other",
    label: "Anything else they should know? (optional)",
    placeholder:
      "Context, a challenge you worked through, where you're applying, deadlines.",
    required: false,
    rows: 2,
  },
];

/** Whether the required reflection questions are all answered. */
export function reflectionsComplete(answers: ReflectionAnswers): boolean {
  return REFLECTION_QUESTIONS.filter((q) => q.required).every((q) =>
    (answers[q.key] ?? "").trim(),
  );
}

// ─── Editable résumé document ───────────────────────────────────────────────────
//
// A snapshot of the whole résumé the student can edit freely on the paper: every
// field, plus reordering and add/remove of list items and sections. Stored per
// recommender as recommenders.resume_doc once they save edits; when absent, the
// résumé is still built live from the packet.

export type ResumeSectionKey =
  | "summary"
  | "education"
  | "activities"
  | "awards"
  | "note";

export const RESUME_SECTION_KEYS: ResumeSectionKey[] = [
  "summary",
  "education",
  "activities",
  "awards",
  "note",
];

export const RESUME_SECTION_TITLES: Record<ResumeSectionKey, string> = {
  summary: "Summary",
  education: "Education",
  activities: "Activities & Leadership",
  awards: "Honors & Awards",
  note: "A note",
};

export type ResumeDocActivity = {
  id: string;
  title: string;
  role: string;
  description: string;
};

export type ResumeDocAward = {
  id: string;
  /** The award/honor name. */
  name: string;
  /** Free-text detail (e.g. "National · Grade 11"). */
  detail: string;
};

export type ResumeDoc = {
  name: string;
  /** The line under the name, e.g. "Intended major: Biology". */
  headline: string;
  school: string;
  grade: string;
  /** GPA / test-score line, e.g. "GPA 3.9 / 4.0 · SAT 1450". */
  stats: string;
  /** Relevant coursework, comma-separated free text. */
  coursework: string;
  summary: string;
  activities: ResumeDocActivity[];
  awards: ResumeDocAward[];
  note: string;
  /** Display order of the body sections. */
  sectionOrder: ResumeSectionKey[];
};

/**
 * The compiled "recommender packet" (brag sheet) — read-only, assembled on the
 * server from the student's existing AppGap data. This is the summary the student
 * shows a teacher, and the same context the AI email draft is grounded in.
 */
export type RecommenderPacket = {
  studentName: string;
  gradeLevel: string | null;
  /** Free-text high-school name from the profile, or null if not provided. */
  highSchool: string | null;
  /** SAT total / ACT composite from the profile, when the student entered them. */
  satScore: number | null;
  actScore: number | null;
  /** Pre-formatted GPA for display (e.g. "3.9 / 4.0"), or null. */
  gpa: string | null;
  intendedMajor: string | null;
  /** Whether the intended major reads as engineering / computer science. */
  engineeringLeaning: boolean;
  targetColleges: PacketCollege[];
  activities: PacketActivity[];
  awards: PacketAward[];
  coursework: PacketCourse[];
  /** The one-line "standout quality" from the AppGap diagnostic, if run. */
  standoutQuality: string | null;
  /** Theme/topic of the finalized personal statement, if any. */
  personalStatementTheme: string | null;
};

export type PacketCollege = { name: string; slug: string | null };

export type PacketActivity = {
  name: string;
  role: string;
  category: string;
  description: string;
  grades: string[];
};

export type PacketAward = { name: string; level: string; grade: string };

export type PacketCourse = { name: string; type: string; gradeLevel: string };

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function isCoreSubject(cat: SubjectCategory | ""): boolean {
  return cat !== "" && CORE_SUBJECTS.includes(cat);
}

export function isStemSubject(cat: SubjectCategory | ""): boolean {
  return cat !== "" && STEM_SUBJECTS.includes(cat);
}

/** The most recent grade a recommender taught, as a number (0 if none set). */
export function latestGrade(grades: GradeLevel[]): number {
  return grades.reduce((max, g) => Math.max(max, Number(g)), 0);
}

/** A recommender counts as "recent" if they taught the student in 11th or 12th. */
export function isRecentRecommender(grades: GradeLevel[]): boolean {
  return grades.some((g) => g === "11" || g === "12");
}
