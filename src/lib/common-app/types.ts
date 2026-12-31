// Shared DTOs for the Common App workspace — the shapes the server loader builds
// and the client workspace, preview, deterministic checks, and AI review all
// consume. Pure types (plus the review context); no React, no DB.

import type { CommonAppReview } from "~/lib/ai/common-app/review-schema";
import type { CommonAppForm } from "./form";

/** One activity, read from the canonical `activities` table (not duplicated). */
export interface ActivityDTO {
  id: string;
  name: string;
  category: string;
  grades: string[];
  leadershipRole: string;
  description: string;
  hoursPerWeek: number | null;
  weeksPerYear: number | null;
}

/** The student's personal essay, referenced from their AppGap essay workspace. */
export interface EssayDTO {
  /** A finalized snapshot exists (vs. only a working draft). */
  finalized: boolean;
  title: string;
  content: string;
  wordCount: number;
}

export type RequirementStatus =
  | "required"
  | "not_required"
  | "conditional"
  | "unknown";

/** A college on the student's list + its verified Courses & Grades requirement. */
export interface CollegeRequirementDTO {
  collegeId: string;
  name: string;
  slug: string;
  status: RequirementStatus;
  conditions: string | null;
  sourceUrl: string | null;
  verifiedAt: string | null;
}

/** A stored Gappy review as loaded for the client (may be absent). */
export interface StoredReviewDTO {
  review: CommonAppReview;
  reviewedHash: string;
  createdAt: string;
}

/** Everything the workspace needs. `form` is the mutable part; the rest is loaded context. */
export interface WorkspaceData {
  cycleId: string;
  form: CommonAppForm;
  activities: ActivityDTO[];
  essay: EssayDTO | null;
  additionalInfo: string;
  colleges: CollegeRequirementDTO[];
  /** Latest stored Gappy review, or null if never run. */
  storedReview: StoredReviewDTO | null;
  /** Whether the user is Pro (gates the AI review action; workspace itself is open). */
  isPro: boolean;
}

/** The static (non-form) context the deterministic checks + AI engine read. */
export interface ReviewContext {
  cycleId: string;
  form: CommonAppForm;
  activities: ActivityDTO[];
  essay: EssayDTO | null;
  additionalInfo: string;
  colleges: CollegeRequirementDTO[];
}
