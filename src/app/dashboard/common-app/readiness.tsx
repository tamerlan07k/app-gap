"use client";

import { CircleAlert, CircleCheck, CircleDot, Lightbulb } from "lucide-react";
import { COMMON_APP_DISCLAIMER } from "~/lib/common-app/cycle";
import type { SectionStatus } from "~/lib/common-app/review-checks";
import { cn } from "~/lib/utils";
import { GappyMascot } from "./gappy-mascot";

// The final readiness screen: a roll-up of completed vs incomplete sections,
// outstanding errors and unaddressed suggestions, college-specific requirements,
// and unverified items — with a strong "ready to review for submission" message
// shown ONLY when every applicable check has passed. Always carries the
// disclaimer that AppGap can't guarantee admission or submit on the student's
// behalf.

export function Readiness({
  statuses,
  errorCount,
  suggestionCount,
  optionalCount,
  requiresCoursesGrades,
  unverifiedCoursesGrades,
  hasReview,
  stale,
  ready,
  onJump,
}: {
  statuses: SectionStatus[];
  errorCount: number;
  suggestionCount: number;
  optionalCount: number;
  requiresCoursesGrades: number;
  unverifiedCoursesGrades: number;
  hasReview: boolean;
  stale: boolean;
  ready: boolean;
  onJump: (slug: string) => void;
}) {
  const completeCount = statuses.filter((s) => s.complete).length;

  return (
    <div className="h-full overflow-auto px-4 py-4">
      {/* Headline */}
      {ready ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-brand-teal/30 bg-brand-teal/5 p-5 text-center">
          <GappyMascot mood="celebrate" className="size-16" />
          <p className="text-base font-bold">
            Your AppGap Common App review is complete.
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            You're ready to review your application for submission! Everything
            applicable checks out here.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
          <GappyMascot mood="idle" className="size-14 shrink-0" />
          <div>
            <p className="text-sm font-semibold">Not quite ready yet</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {completeCount} of {statuses.length} sections complete.
              {errorCount > 0
                ? ` ${errorCount} item${errorCount === 1 ? "" : "s"} to fix.`
                : ""}
              {!hasReview
                ? " Run Gappy's review to check the rest."
                : stale
                  ? " Re-run Gappy's review — your answers changed."
                  : ""}
            </p>
          </div>
        </div>
      )}

      {/* Tallies */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Tally
          label="To fix"
          value={errorCount}
          tone={errorCount > 0 ? "warn" : "ok"}
          icon={<CircleAlert className="size-3.5" />}
        />
        <Tally
          label="To consider"
          value={suggestionCount}
          tone="neutral"
          icon={<Lightbulb className="size-3.5" />}
        />
        <Tally
          label="Optional"
          value={optionalCount}
          tone="neutral"
          icon={<CircleDot className="size-3.5" />}
        />
      </div>

      {/* Section checklist */}
      <div className="mt-4">
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          Sections
        </p>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {statuses.map((s) => (
            <li key={s.slug}>
              <button
                type="button"
                onClick={() => onJump(s.slug)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-muted/40"
              >
                {s.complete ? (
                  <CircleCheck className="size-4 shrink-0 text-brand-teal" />
                ) : s.started ? (
                  <CircleDot className="size-4 shrink-0 text-amber-500" />
                ) : (
                  <span className="size-4 shrink-0 rounded-full border-2 border-muted-foreground/30" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="text-sm font-medium">{s.label}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {s.note}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* College requirements */}
      {(requiresCoursesGrades > 0 || unverifiedCoursesGrades > 0) && (
        <div className="mt-4 rounded-xl border border-border bg-card p-3 text-xs">
          <p className="font-semibold">College-specific requirements</p>
          {requiresCoursesGrades > 0 ? (
            <p className="mt-1 text-muted-foreground">
              {requiresCoursesGrades} college
              {requiresCoursesGrades === 1 ? "" : "s"} on your list require the
              Courses & Grades section.
            </p>
          ) : null}
          {unverifiedCoursesGrades > 0 ? (
            <p className="mt-1 text-muted-foreground">
              {unverifiedCoursesGrades} college
              {unverifiedCoursesGrades === 1 ? "" : "s"} need manual
              verification — confirm their requirements before submitting.
            </p>
          ) : null}
        </div>
      )}

      {/* Disclaimer — always present */}
      <p className="mt-4 rounded-xl bg-muted/50 p-3 text-[11px] leading-relaxed text-muted-foreground">
        {COMMON_APP_DISCLAIMER}
      </p>
    </div>
  );
}

function Tally({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: number;
  tone: "warn" | "ok" | "neutral";
  icon: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border p-2.5 text-center",
        tone === "warn"
          ? "border-destructive/30 bg-destructive/5"
          : "border-border bg-card",
      )}
    >
      <div
        className={cn(
          "flex items-center justify-center gap-1 text-lg font-bold tabular-nums",
          tone === "warn" ? "text-destructive" : "text-foreground",
        )}
      >
        {icon}
        {value}
      </div>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
