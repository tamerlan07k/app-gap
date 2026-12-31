// The Common App review contract — categories, severities, the anchored-comment
// shape, and the VERIFIED set of AppGap tools Gappy may point students to. Pure
// (zod + plain data), shared by the review engine, the client workspace, and the
// document preview so all three agree on the shape and no link is ever a guess.

import { z } from "zod";

// ─── Categories & severity ──────────────────────────────────────────────────────

export const REVIEW_CATEGORIES = [
  "typos_grammar",
  "clarity",
  "consistency",
  "completeness",
  "presentation",
  "strategy",
] as const;

export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ReviewCategory, string> = {
  typos_grammar: "Typos & Grammar",
  clarity: "Clarity",
  consistency: "Consistency",
  completeness: "Completeness",
  presentation: "Presentation",
  strategy: "Application Strategy",
};

// Three deliberately-distinct weights, so the student can tell a real error from
// a judgment call from a take-it-or-leave-it stylistic nudge.
export const REVIEW_SEVERITIES = ["error", "suggestion", "optional"] as const;
export type ReviewSeverity = (typeof REVIEW_SEVERITIES)[number];

export const SEVERITY_LABELS: Record<ReviewSeverity, string> = {
  error: "Should fix",
  suggestion: "Worth considering",
  optional: "Optional polish",
};

// ─── Verified tool links ──────────────────────────────────────────────────────
// Gappy returns only a `toolKey`; the app resolves it to a REAL route here, so a
// recommendation can never be a dead end or a hallucinated path. Every href is an
// actual AppGap route.

export const REVIEW_TOOL_KEYS = [
  "activities",
  "activity_writing",
  "personal_statement",
  "supplemental",
  "gap_analysis",
  "colleges",
  "coursework",
] as const;

export type ReviewToolKey = (typeof REVIEW_TOOL_KEYS)[number];

export interface ToolLink {
  label: string;
  href: string;
  blurb: string;
}

export const REVIEW_TOOL_LINKS: Record<ReviewToolKey, ToolLink> = {
  activities: {
    label: "Edit Activities",
    href: "/dashboard/profile/activities",
    blurb: "Add, reorder, or refine your activities.",
  },
  activity_writing: {
    label: "Open Activity Rewriter",
    href: "/dashboard/application-writing/activity-additional-info",
    blurb: "Score and sharpen an activity description.",
  },
  personal_statement: {
    label: "Open Personal Statement",
    href: "/dashboard/application-writing/personal-statement",
    blurb: "Draft and get line-by-line feedback on your essay.",
  },
  supplemental: {
    label: "Open Supplemental Essays",
    href: "/dashboard/application-writing/supplemental-essays",
    blurb: "Work on your college-specific essays.",
  },
  gap_analysis: {
    label: "See Gap Analysis",
    href: "/dashboard/roadmaps",
    blurb: "Understand how this fits your overall application.",
  },
  colleges: {
    label: "Open My Colleges",
    href: "/dashboard/colleges",
    blurb: "Review your college list and requirements.",
  },
  coursework: {
    label: "Open Coursework",
    href: "/dashboard/profile/coursework",
    blurb: "Analyze your academic path.",
  },
};

// ─── Comment & review schema ────────────────────────────────────────────────────

/**
 * Where a comment points in the document preview. `sectionSlug` is always present
 * so the preview can scroll to the right section; `fieldId` narrows to one field;
 * `quote` is an EXACT substring of that field's value so the preview can highlight
 * the precise span (the proven line-by-line technique).
 */
export const anchorSchema = z.object({
  sectionSlug: z.string(),
  fieldId: z.string().nullable().optional(),
  quote: z.string().nullable().optional(),
});

export type ReviewAnchor = z.infer<typeof anchorSchema>;

export const reviewCommentSchema = z.object({
  category: z.enum(REVIEW_CATEGORIES),
  severity: z.enum(REVIEW_SEVERITIES),
  // A short headline for the comment card.
  title: z.string(),
  // WHY Gappy is flagging it — always an explanation, never just "fix this".
  detail: z.string(),
  anchor: anchorSchema,
  // Optional pointer to an existing AppGap tool (resolved via REVIEW_TOOL_LINKS).
  toolKey: z.enum(REVIEW_TOOL_KEYS).nullable().optional(),
});

export type ReviewComment = z.infer<typeof reviewCommentSchema>;

export const reviewSchema = z.object({
  overview: z.string(),
  comments: z.array(reviewCommentSchema).max(60),
});

export type CommonAppReview = z.infer<typeof reviewSchema>;

/** A comment with a stable client id + resolved tool link, as the UI consumes it. */
export interface ResolvedComment extends ReviewComment {
  id: string;
  tool: ToolLink | null;
}

/** Attach stable ids and resolve tool links for the UI. */
export function resolveComments(comments: ReviewComment[]): ResolvedComment[] {
  return comments.map((c, i) => ({
    ...c,
    id: `cmt-${i}`,
    tool: c.toolKey ? (REVIEW_TOOL_LINKS[c.toolKey] ?? null) : null,
  }));
}
