"use client";

import { ArrowUpRight, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import type { CycleConfig } from "~/lib/common-app/cycle";
import type { ActivityDTO } from "~/lib/common-app/types";
import { cn } from "~/lib/utils";

// Activities & Experiences — reads the canonical `activities` table (the student
// maintains one list) and presents it in Common App terms, with the cycle's
// character limits surfaced so over-limit descriptions are visible. Editing is
// deliberately NOT duplicated here: it links out to the Activities editor and the
// Activity Rewriter, so there's a single source of truth.

export function ActivitiesSection({
  activities,
  cycle,
}: {
  activities: ActivityDTO[];
  cycle: CycleConfig;
}) {
  const limit = cycle.maxActivities;
  const descLimit = cycle.activityLimits.activityDescription;

  if (activities.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-6 text-center">
        <p className="text-sm font-medium">No activities yet</p>
        <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
          The Common App lets you list up to {limit} activities and experiences.
          Add yours in the Activities editor — they'll appear here and in your
          document preview automatically.
        </p>
        <Button asChild size="sm" className="mt-4">
          <Link href="/dashboard/profile/activities">
            <Plus />
            Add activities
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          <span
            className={cn(
              "font-semibold",
              activities.length > limit
                ? "text-destructive"
                : "text-foreground",
            )}
          >
            {activities.length}
          </span>{" "}
          of {limit} used
          {activities.length > limit
            ? ` — the Common App caps this at ${limit}`
            : ""}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/profile/activities">
            Edit activities
            <ArrowUpRight />
          </Link>
        </Button>
      </div>

      <ol className="space-y-2.5">
        {activities.slice(0, Math.max(limit, activities.length)).map((a, i) => {
          const over = a.description.length > descLimit;
          const ranked = i + 1;
          return (
            <li
              key={a.id}
              className={cn(
                "rounded-xl border border-border bg-card p-3.5",
                ranked > limit && "opacity-60",
              )}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-xs font-semibold text-brand-teal tabular-nums">
                  {ranked}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <p className="text-sm font-semibold">
                      {a.name || "Untitled activity"}
                    </p>
                    {a.leadershipRole ? (
                      <p className="text-xs text-muted-foreground">
                        {a.leadershipRole}
                      </p>
                    ) : null}
                  </div>
                  {a.category ? (
                    <p className="mt-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                      {a.category}
                    </p>
                  ) : null}
                  {a.description ? (
                    <p className="mt-1.5 text-xs leading-relaxed text-foreground/80">
                      {a.description}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-xs italic text-muted-foreground">
                      No description yet.
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <span
                      className={cn(
                        "tabular-nums",
                        over && "font-medium text-destructive",
                      )}
                    >
                      {a.description.length}/{descLimit} chars
                    </span>
                    {a.hoursPerWeek != null ? (
                      <span>{a.hoursPerWeek} hrs/wk</span>
                    ) : null}
                    {a.weeksPerYear != null ? (
                      <span>{a.weeksPerYear} wks/yr</span>
                    ) : null}
                    {over ? (
                      <Link
                        href="/dashboard/application-writing/activity-additional-info"
                        className="inline-flex items-center gap-1 font-medium text-brand-teal hover:underline"
                      >
                        <TriangleAlert className="size-3" />
                        Tighten in Activity Rewriter
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
