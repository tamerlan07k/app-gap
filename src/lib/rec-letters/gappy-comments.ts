// Gappy's Rec Letters coaching — a DETERMINISTIC comment engine (no AI, no cost,
// always live). It reads the student's recommender list + compiled packet and
// returns warm, specific side-comments about their MIX of recommenders and how it
// fits their goals. The guidance is grounded in widely published admissions advice
// (College Board BigFuture, JHU, college admissions pages); the exact letter
// requirements vary by school, so every comment points the student back to their
// own college list to verify rather than stating a universal rule.
//
// Why deterministic (not the AI): this is structural advice about the SET of
// people chosen — counts, subjects, grade levels, STEM-for-engineering — which is
// exactly computable and must never hallucinate a teacher the student didn't add.
// The AI is reserved for drafting the request email (see lib/ai/rec-letters).

import {
  CORE_SUBJECTS,
  type GradeLevel,
  isRecentRecommender,
  type Recommender,
  type RecommenderPacket,
  SUBJECT_CATEGORY_LABELS,
  type SubjectCategory,
} from "./types";

export type GappyTone = "praise" | "warning" | "tip" | "nudge";
export type GappyCommentMood = "idle" | "talking" | "pointing" | "celebrate";

export type GappyComment = {
  /** Stable id (used as a React key and for deterministic ordering). */
  id: string;
  tone: GappyTone;
  /** Which Gappy animation to play while this comment is focused. */
  mood: GappyCommentMood;
  title: string;
  detail: string;
  /** Optional deep link into the AppGap tool that helps act on the comment. */
  cta?: { label: string; href: string };
  /** Sort priority — lower surfaces first (warnings → nudges → tips → praise). */
  priority: number;
};

// Most colleges ask for exactly two teacher recommendations; a few want one, and
// some accept a limited number of extra/supplemental letters. These drive the
// count guidance (always framed as "most schools", with a link to verify).
const TYPICAL_TEACHER_LETTERS = 2;
const OVER_ASK_THRESHOLD = 4;

const COLLEGES_CTA = {
  label: "Check each college's rules",
  href: "/dashboard/colleges",
};
const ROADMAP_CTA = {
  label: "See your deadlines",
  href: "/dashboard/workspace",
};

function subjectLabel(cat: SubjectCategory): string {
  return SUBJECT_CATEGORY_LABELS[cat];
}

/** Join a list of names into "A", "A and B", or "A, B, and C". */
function joinNames(names: string[]): string {
  const clean = names.filter(Boolean);
  if (clean.length === 0) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")}, and ${clean[clean.length - 1]}`;
}

/** A short display handle for a recommender ("Ms. Rivera", else the subject). */
function handle(r: Recommender): string {
  return r.name.trim() || r.subject.trim() || "this recommender";
}

export function buildGappyComments(
  recommenders: Recommender[],
  packet: RecommenderPacket,
): GappyComment[] {
  const out: GappyComment[] = [];

  const teachers = recommenders.filter((r) => r.relationship === "teacher");
  const nonTeachers = recommenders.filter((r) => r.relationship !== "teacher");
  const teacherCats = teachers
    .map((t) => t.subjectCategory)
    .filter((c): c is SubjectCategory => c !== "");
  const distinctCats = new Set(teacherCats);
  const coreTeachers = teachers.filter(
    (t) =>
      t.subjectCategory !== "" && CORE_SUBJECTS.includes(t.subjectCategory),
  );

  // ── Empty state ─────────────────────────────────────────────────────────────
  if (recommenders.length === 0) {
    out.push({
      id: "empty-welcome",
      tone: "tip",
      mood: "talking",
      title: "Let's line up your recommenders",
      detail:
        "Most colleges ask for two teacher letters. Add the teachers you're considering and I'll sanity-check the mix — subjects, grade levels, and fit for your major — as you go.",
      priority: 10,
    });
    out.push({
      id: "empty-who",
      tone: "tip",
      mood: "idle",
      title: "Pick teachers who know you",
      detail:
        "The strongest letters come from teachers who've seen how you think and grow — not necessarily the class you got the highest grade in. Skip family and friends; colleges won't weigh them.",
      priority: 20,
    });
    return out;
  }

  // ── Count of teacher letters ──────────────────────────────────────────────────
  if (teachers.length === 0) {
    out.push({
      id: "no-teacher",
      tone: "warning",
      mood: "pointing",
      title: "You'll need at least one teacher",
      detail: `Almost every college requires teacher recommendations — usually ${TYPICAL_TEACHER_LETTERS}. Coaches, employers, and mentors are great as extra letters, but they rarely replace a core teacher.`,
      cta: COLLEGES_CTA,
      priority: 5,
    });
  } else if (teachers.length === 1) {
    out.push({
      id: "one-teacher",
      tone: "nudge",
      mood: "talking",
      title: "Consider a second teacher",
      detail: `Most schools want ${TYPICAL_TEACHER_LETTERS} teacher letters. Adding a second — ideally from a different subject — lets admissions see more than one side of you.`,
      priority: 30,
    });
  } else if (teachers.length >= OVER_ASK_THRESHOLD) {
    out.push({
      id: "over-ask",
      tone: "warning",
      mood: "pointing",
      title: "That may be more than schools accept",
      detail: `You've got ${teachers.length} teachers lined up, but most colleges only read ${TYPICAL_TEACHER_LETTERS} (and cap extras). Decide who makes your strongest case rather than asking everyone — too many letters can dilute your file.`,
      cta: COLLEGES_CTA,
      priority: 8,
    });
  }

  // ── Recency: prefer 11th/12th-grade teachers ──────────────────────────────────
  if (teachers.length > 0) {
    const recent = teachers.filter((t) => isRecentRecommender(t.grades));
    const anyGradeSet = teachers.some((t) => t.grades.length > 0);
    if (recent.length === 0 && anyGradeSet) {
      out.push({
        id: "need-recent",
        tone: "tip",
        mood: "pointing",
        title: "Lean on junior/senior-year teachers",
        detail:
          "Letters are strongest from 11th- and 12th-grade teachers — they know the student you are now. A 9th- or 10th-grade teacher is fine as a second voice, especially if you've stayed in touch, but try to make at least one recent.",
        priority: 25,
      });
    } else if (recent.length > 0) {
      out.push({
        id: "recent-good",
        tone: "praise",
        mood: "celebrate",
        title: "Recent teachers — nice",
        detail: `${joinNames(recent.map(handle))} taught you in 11th or 12th grade, so ${recent.length === 1 ? "that letter" : "those letters"} will reflect who you are right now. That's exactly what admissions wants.`,
        priority: 80,
      });
    }
  }

  // ── Core academic subjects ──────────────────────────────────────────────────
  if (
    teachers.length > 0 &&
    coreTeachers.length === 0 &&
    teacherCats.length > 0
  ) {
    out.push({
      id: "need-core",
      tone: "tip",
      mood: "talking",
      title: "Add a core-subject teacher",
      detail:
        "Admissions officers most want letters from core academic classes — English, math, science, social studies, or a world language. An arts or elective teacher is a lovely extra, but anchor your letters in a core subject first.",
      priority: 28,
    });
  }

  // ── Subject diversity ─────────────────────────────────────────────────────────
  if (teachers.length >= 2 && teacherCats.length >= 2) {
    if (distinctCats.size === 1) {
      const cat = [...distinctCats][0];
      out.push({
        id: "diversify-subjects",
        tone: "tip",
        mood: "pointing",
        title: "Mix up the subjects",
        detail: `Both of your teacher letters are ${subjectLabel(cat)}. Two different departments — say a ${subjectLabel(cat)} teacher and one from the humanities — show admissions different sides of how you think.`,
        priority: 27,
      });
    } else if (distinctCats.size >= 2) {
      out.push({
        id: "diverse-good",
        tone: "praise",
        mood: "celebrate",
        title: "Good subject balance",
        detail: `Your letters span ${joinNames([...distinctCats].map((c) => subjectLabel(c as SubjectCategory)))} — that range gives admissions a fuller picture of you than two letters from the same class would.`,
        priority: 82,
      });
    }
  }

  // ── STEM letter for engineering / CS applicants ───────────────────────────────
  if (packet.engineeringLeaning && teachers.length > 0) {
    const hasStem = teachers.some(
      (t) => t.subjectCategory === "math" || t.subjectCategory === "science",
    );
    if (!hasStem) {
      out.push({
        id: "need-stem",
        tone: "warning",
        mood: "pointing",
        title: "Engineering? Get a math or science letter",
        detail: `Your intended major leans engineering/CS, and many engineering programs REQUIRE one letter from a math or science teacher (Columbia, Cornell, and MIT all do). None of your teachers is STEM yet — add one.`,
        cta: COLLEGES_CTA,
        priority: 6,
      });
    } else {
      out.push({
        id: "stem-good",
        tone: "praise",
        mood: "celebrate",
        title: "STEM letter — on point for engineering",
        detail:
          "A math/science teacher on your list is exactly what engineering programs look for (several require one). Pair it with a humanities teacher and you've covered the classic two-letter ask.",
        priority: 81,
      });
    }
  }

  // ── Non-teacher / supplemental letters ─────────────────────────────────────────
  if (nonTeachers.length > 0) {
    const kinds = joinNames(
      [...new Set(nonTeachers.map((r) => r.relationship))].map((k) =>
        k === "employer" ? "employer" : k,
      ),
    );
    out.push({
      id: "supplemental-context",
      tone: "tip",
      mood: "talking",
      title: "Extra letters: add, don't replace",
      detail: `A ${kinds} letter can add real context — but treat it as supplemental. Send it only if a college accepts extra letters and it shows something your teachers can't, and check the per-school limit first.`,
      cta: COLLEGES_CTA,
      priority: 40,
    });
  }

  // ── Standing tips (always useful once there's at least one recommender) ────────
  out.push({
    id: "timing",
    tone: "tip",
    mood: "idle",
    title: "Ask early — about two months out",
    detail:
      "Give each recommender at least a month or two before your earliest deadline. Teachers write many letters in the fall, so asking early (and politely) gets you a more thoughtful one.",
    cta: ROADMAP_CTA,
    priority: 50,
  });

  out.push({
    id: "brag-sheet",
    tone: "tip",
    mood: "pointing",
    title: "Hand them your packet",
    detail:
      "The summary on the left is your brag sheet — share it when you ask. Reminding a teacher of your specific projects, roles, and goals helps them write with concrete detail instead of generalities.",
    priority: 55,
  });

  // Sort by priority (stable for equal priorities by insertion order via index).
  return out
    .map((c, i) => ({ c, i }))
    .sort((a, b) => a.c.priority - b.c.priority || a.i - b.i)
    .map(({ c }) => c);
}

/** A compact one-line headline for the Gappy panel (what to look at first). */
export function gappyHeadline(comments: GappyComment[]): string {
  const warning = comments.find((c) => c.tone === "warning");
  if (warning) return warning.title;
  const nudge = comments.find((c) => c.tone === "nudge");
  if (nudge) return nudge.title;
  const praise = comments.find((c) => c.tone === "praise");
  if (praise) return "Looking good — a couple of pointers.";
  return "A few pointers as you line up your letters.";
}

// Re-export for convenience so callers can import grade typing from one place.
export type { GradeLevel };
