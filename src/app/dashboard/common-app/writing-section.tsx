"use client";

import { ArrowUpRight, CircleCheck, PenLine } from "lucide-react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import type { CycleConfig } from "~/lib/common-app/cycle";
import { PERSONAL_ESSAY_PROMPTS } from "~/lib/common-app/sections";
import type { EssayDTO } from "~/lib/common-app/types";
import { cn } from "~/lib/utils";

// Writing section — the personal essay + optional Additional Information. The
// essay text is NOT re-entered here: it's referenced from the student's AppGap
// Personal Statement (finalized or draft) and Additional Information, so the
// Common App workspace stays in sync with the essay tools. The one thing stored
// here is which of the seven prompts the essay answers.

function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function WritingSection({
  values,
  onChange,
  essay,
  additionalInfo,
  cycle,
}: {
  values: Record<string, string>;
  onChange: (fieldId: string, value: string) => void;
  essay: EssayDTO | null;
  additionalInfo: string;
  cycle: CycleConfig;
}) {
  const promptId = values.personalEssayPrompt ?? "";
  const aiWords = wordCount(additionalInfo);
  const aiOver = aiWords > cycle.additionalInfoWordLimit;
  const challenges = values.challenges ?? "";
  const challengeWords = wordCount(challenges);
  const challengeOver = challengeWords > cycle.challengesWordLimit;

  return (
    <div className="space-y-6">
      {/* Personal essay */}
      <section className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="ca-essay-prompt" className="text-xs">
            Personal essay prompt
          </Label>
          <select
            id="ca-essay-prompt"
            value={promptId}
            onChange={(e) => onChange("personalEssayPrompt", e.target.value)}
            className={cn(
              "w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none dark:bg-input/30",
              "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
              !promptId && "text-muted-foreground",
            )}
          >
            <option value="">Choose the prompt you're answering…</option>
            {PERSONAL_ESSAY_PROMPTS.map((p, i) => (
              <option key={p.value} value={p.value} className="text-foreground">
                {`Prompt ${i + 1}: ${p.label.slice(0, 80)}${p.label.length > 80 ? "…" : ""}`}
              </option>
            ))}
          </select>
        </div>

        {essay ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold">
                    {essay.title}
                  </p>
                  {essay.finalized ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-teal/10 px-2 py-0.5 text-[10px] font-medium text-brand-teal">
                      <CircleCheck className="size-3" />
                      Finalized
                    </span>
                  ) : (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Draft
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    "mt-0.5 text-xs tabular-nums",
                    essay.wordCount > cycle.personalEssayWordMax
                      ? "font-medium text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {essay.wordCount} words (limit {cycle.personalEssayWordMin}–
                  {cycle.personalEssayWordMax})
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/application-writing/personal-statement">
                  Edit essay
                  <ArrowUpRight />
                </Link>
              </Button>
            </div>
            <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-foreground/70">
              {essay.content}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border p-5 text-center">
            <p className="text-sm font-medium">No personal essay yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              Draft your {cycle.personalEssayWordMin}–
              {cycle.personalEssayWordMax}
              -word personal statement in the AppGap essay workspace. Once you
              write or finalize it, it appears here.
            </p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/dashboard/application-writing/personal-statement">
                <PenLine />
                Open Personal Statement
              </Link>
            </Button>
          </div>
        )}
      </section>

      {/* Additional information */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">
            Additional information (optional)
          </p>
          <span
            className={cn(
              "text-[11px] tabular-nums",
              aiOver ? "font-medium text-destructive" : "text-muted-foreground",
            )}
          >
            {aiWords}/{cycle.additionalInfoWordLimit} words
          </span>
        </div>
        {additionalInfo.trim() ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="line-clamp-4 text-xs leading-relaxed text-foreground/70">
              {additionalInfo}
            </p>
            <Button
              asChild
              variant="link"
              size="sm"
              className="mt-1 h-auto p-0"
            >
              <Link href="/dashboard/application-writing/activity-additional-info">
                Edit in Application Writing
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Optional — up to {cycle.additionalInfoWordLimit} words for context
            that doesn't fit elsewhere.{" "}
            <Link
              href="/dashboard/application-writing/activity-additional-info"
              className="font-medium text-brand-teal hover:underline"
            >
              Add it in Application Writing
            </Link>
            .
          </p>
        )}
      </section>

      {/* Challenges and circumstances — the optional box that replaced the old
          "Community Disruption" question. Edited here (no separate AppGap tool)
          and stored with the Common App workspace. */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="ca-challenges" className="text-sm font-semibold">
            Challenges &amp; circumstances (optional)
          </Label>
          <span
            className={cn(
              "text-[11px] tabular-nums",
              challengeOver
                ? "font-medium text-destructive"
                : "text-muted-foreground",
            )}
          >
            {challengeWords}/{cycle.challengesWordLimit} words
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Optional. Share any challenges or circumstances (for example a
          hardship, a disruption to your learning, or something about your
          community) that you'd like colleges to understand. Leave it blank if
          nothing applies — it's never expected.
        </p>
        <Textarea
          id="ca-challenges"
          value={challenges}
          onChange={(e) => onChange("challenges", e.target.value)}
          rows={4}
          placeholder="Optional — up to 250 words."
          aria-describedby="ca-challenges-count"
        />
        {challengeOver ? (
          <p id="ca-challenges-count" className="text-[11px] text-destructive">
            Over the {cycle.challengesWordLimit}-word limit — the Common App
            will cut anything past it.
          </p>
        ) : null}
      </section>
    </div>
  );
}
