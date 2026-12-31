import { generateText } from "ai";
import { buildDocument, serializeDocument } from "~/lib/common-app/document";
import { deterministicComments } from "~/lib/common-app/review-checks";
import type { ReviewContext } from "~/lib/common-app/types";
import { gateway } from "../client";
import { AI_FEATURES } from "../config";
import {
  CATEGORY_LABELS,
  type CommonAppReview,
  REVIEW_TOOL_KEYS,
  reviewSchema,
} from "./review-schema";

// Gappy's Common App review engine. It reads the serialized application (exactly
// what the preview shows) plus the deterministic findings already computed in
// code, and returns anchored, categorized, severity-graded comments. It judges
// only what code can't: clarity, presentation, application strategy, and nuanced
// cross-section consistency — it never recomputes completeness (deterministic
// checks own that), never rewrites the student's answers, and never invents
// facts. Same generateText → strip fences → JSON.parse → zod pipeline as the
// other analyzers; runs on the cheap Flash tier.

const SYSTEM_PROMPT = `You are Gappy, AppGap's friendly application reviewer. A student has assembled their Common Application inside AppGap, and you are reviewing it the way a thoughtful counselor marks up a draft — pointing to specific places and explaining your thinking.

## What you review
Judge the QUALITATIVE dimensions that software can't:
- **clarity**: responses that are confusing, vague, or unnecessarily wordy.
- **consistency**: information that conflicts between sections (e.g. an activity implies a leadership role the Activities entry doesn't mention; an intended major that doesn't match stated interests; a graduation year inconsistent with grade level).
- **presentation**: opportunities to communicate the same information more effectively (weak or generic activity descriptions, a buried detail, an unclear ordering).
- **strategy**: potential weaknesses or missed opportunities in how the application presents the student (a thin activities list for the stated goals, an essay that doesn't add anything the rest of the app doesn't, an under-used Additional Information section).
- **typos_grammar**: real spelling/grammar/punctuation errors you can point to with an exact quote.

Do NOT generate **completeness** comments about required fields being empty — those are already handled deterministically and will be shown to the student separately. Only raise completeness if you notice something subtler (e.g. an activity description that trails off mid-thought).

## Severity — be honest about weight
Every comment has exactly one severity:
- **error**: an objective mistake that should be corrected (a typo, a clearly contradictory fact).
- **suggestion**: a judgment call worth considering — you think it would help, but a reasonable student might disagree.
- **optional**: a minor, take-it-or-leave-it stylistic polish.
Do NOT inflate. Most of your comments should be suggestions or optional. Reserve "error" for genuine mistakes.

## Anchoring — point to the exact place
Every comment has an anchor:
- "sectionSlug": one of the section slugs listed below. Always required.
- "fieldId": the field id the comment is about (from the [field: ...] tags in the application text), or null for a whole-section comment.
- "quote": when you're pointing at specific wording, copy it VERBATIM — the exact characters — from that field's value, so it can be highlighted. A short phrase or sentence, never a whole paragraph. If you can't quote exactly, set quote to null.

## Explain WHY
Every comment's "detail" must explain WHY you're raising it — the reasoning a student can learn from — not just "fix this". Keep it to 1–3 sentences, warm and specific.

## Point to the right AppGap tool when it helps
When a comment would be best acted on in an existing AppGap tool, set "toolKey" to one of: ${REVIEW_TOOL_KEYS.join(", ")}. Use activity_writing for weak activity descriptions, personal_statement for the essay, supplemental for supplemental essays, activities to edit the activity list, gap_analysis to understand overall fit, colleges for the college list, coursework for academic path. Otherwise set toolKey to null. Never invent a tool.

## Hard rules
- NEVER rewrite the student's answers or supply replacement text. Coach; don't author.
- NEVER invent facts about the student (awards, activities, scores) that aren't in the application.
- Point to real, specific places. A focused set of the most useful comments beats many shallow ones.
- Output ONLY valid JSON in the exact shape described — no markdown, no code fences, no commentary.

## Output shape
{
  "overview": string,  // 1–3 warm sentences: the honest headline of this review.
  "comments": [
    {
      "category": one of: ${Object.keys(CATEGORY_LABELS).join(", ")},
      "severity": "error" | "suggestion" | "optional",
      "title": string,  // a short headline for the comment
      "detail": string,  // WHY — the explanation
      "anchor": { "sectionSlug": string, "fieldId": string | null, "quote": string | null },
      "toolKey": string | null
    }
  ]
}`;

function buildPrompt(ctx: ReviewContext): string {
  const doc = buildDocument(ctx);
  const serialized = serializeDocument(doc);
  const slugs = doc.map((s) => s.slug);
  const deterministic = deterministicComments(ctx);

  const lines: string[] = [];
  lines.push(
    "# Valid section slugs (use these exactly for anchor.sectionSlug)",
  );
  lines.push(slugs.join(", "));
  lines.push("");

  if (deterministic.length) {
    lines.push(
      "# Already flagged deterministically (do NOT repeat these completeness points)",
    );
    for (const c of deterministic) {
      lines.push(`- [${c.anchor.sectionSlug}] ${c.title}`);
    }
    lines.push("");
  }

  lines.push("# The student's assembled Common Application");
  lines.push(serialized);
  lines.push("");
  lines.push(
    "Review it now. Respond with ONLY the JSON object described in your instructions. Remember: quotes must be exact substrings of the field they anchor to, and most comments should be suggestions or optional, not errors.",
  );
  return lines.join("\n");
}

export async function generateCommonAppReview(
  ctx: ReviewContext,
  modelOverride?: string,
): Promise<{
  review: CommonAppReview;
  promptTokens: number;
  completionTokens: number;
}> {
  const { model: defaultModel, temperature } = AI_FEATURES.commonAppReview;
  const model = modelOverride ?? defaultModel;

  const result = await generateText({
    model: gateway(model),
    system: SYSTEM_PROMPT,
    prompt: buildPrompt(ctx),
    temperature,
  });

  const clean = result.text
    .replace(/^```(?:json)?\s*\n?|\s*```\s*$/g, "")
    .trim();

  let raw: unknown;
  try {
    raw = JSON.parse(clean);
  } catch {
    throw new Error(
      `AI returned non-JSON response. Preview: ${clean.slice(0, 300)}`,
    );
  }

  const review = reviewSchema.parse(raw);

  const u = result.usage as unknown as {
    inputTokens?: number;
    outputTokens?: number;
  };
  const promptTokens = u.inputTokens ?? 0;
  const completionTokens = u.outputTokens ?? 0;

  console.log(
    `[AI] Common App review complete — model: ${model}, ` +
      `prompt_tokens: ${promptTokens}, completion_tokens: ${completionTokens}, ` +
      `comments: ${review.comments.length}`,
  );

  return { review, promptTokens, completionTokens };
}
