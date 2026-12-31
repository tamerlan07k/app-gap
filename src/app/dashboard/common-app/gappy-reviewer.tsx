"use client";

import {
  ArrowUpRight,
  CircleAlert,
  Lightbulb,
  RefreshCw,
  Sparkle,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Button } from "~/components/ui/button";
import {
  CATEGORY_LABELS,
  REVIEW_CATEGORIES,
  type ResolvedComment,
  type ReviewCategory,
  type ReviewSeverity,
  SEVERITY_LABELS,
} from "~/lib/ai/common-app/review-schema";
import { cn } from "~/lib/utils";
import { GappyMascot } from "./gappy-mascot";

// Gappy's review panel: the mascot presenting feedback, grouped by category, with
// honest severities, an explanation on every comment, verified links into the
// right AppGap tool, and "Show in document" to highlight the exact spot in the
// preview. Deterministic + AI comments are merged by the workspace and passed in
// already resolved.

const SEVERITY_ORDER: Record<ReviewSeverity, number> = {
  error: 0,
  suggestion: 1,
  optional: 2,
};

const SEVERITY_STYLE: Record<ReviewSeverity, string> = {
  error: "bg-destructive/10 text-destructive",
  suggestion: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  optional: "bg-muted text-muted-foreground",
};

export function GappyReviewer({
  comments,
  overview,
  hasReview,
  stale,
  running,
  error,
  lastReviewedAt,
  activeCommentId,
  onActivate,
  onRun,
}: {
  comments: ResolvedComment[];
  overview: string | null;
  hasReview: boolean;
  stale: boolean;
  running: boolean;
  error: string | null;
  lastReviewedAt: string | null;
  activeCommentId: string | null;
  onActivate: (id: string) => void;
  onRun: () => void;
}) {
  const grouped = useMemo(() => {
    const byCat = new Map<ReviewCategory, ResolvedComment[]>();
    for (const c of comments) {
      const list = byCat.get(c.category) ?? [];
      list.push(c);
      byCat.set(c.category, list);
    }
    for (const list of byCat.values()) {
      list.sort(
        (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
      );
    }
    return REVIEW_CATEGORIES.map((cat) => ({
      category: cat,
      items: byCat.get(cat) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [comments]);

  const errorCount = comments.filter((c) => c.severity === "error").length;
  const mood = running ? "talking" : activeCommentId ? "pointing" : "idle";

  return (
    <div className="flex h-full flex-col">
      {/* Gappy header */}
      <div className="flex items-start gap-3 border-b border-border px-4 py-3.5">
        <GappyMascot mood={mood} className="size-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Gappy's review</p>
          <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
            {running
              ? "Reading through your whole application…"
              : overview
                ? overview
                : "I'll read your whole Common App and point out anything worth a second look — typos, unclear answers, inconsistencies, and chances to present yourself better."}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={onRun} disabled={running}>
              {running ? (
                <>
                  <RefreshCw className="size-3.5 animate-spin" />
                  Reviewing…
                </>
              ) : hasReview ? (
                <>
                  <RefreshCw className="size-3.5" />
                  Re-run review
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5" />
                  Run Gappy review
                </>
              )}
            </Button>
            {hasReview && !running ? (
              <span className="text-[11px] text-muted-foreground">
                {comments.length} note{comments.length === 1 ? "" : "s"}
                {errorCount > 0 ? ` · ${errorCount} to fix` : ""}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        {error ? (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
            <CircleAlert className="size-4 shrink-0" />
            {error}
          </p>
        ) : null}

        {stale && hasReview && !running ? (
          <p className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
            <CircleAlert className="mt-px size-4 shrink-0" />
            <span>
              You've edited your application since this review ran, so some
              notes below may be out of date. Re-run the review to refresh them.
            </span>
          </p>
        ) : null}

        {comments.length === 0 && !running ? (
          hasReview ? (
            <EmptyAllClear />
          ) : (
            <p className="py-10 text-center text-xs text-muted-foreground">
              Run a review to see Gappy's feedback here.
            </p>
          )
        ) : (
          <div className="space-y-5">
            {grouped.map((group) => (
              <section key={group.category}>
                <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <CategoryIcon category={group.category} />
                  {CATEGORY_LABELS[group.category]}
                  <span className="font-normal">({group.items.length})</span>
                </h4>
                <div className="space-y-2">
                  {group.items.map((c) => (
                    <CommentCard
                      key={c.id}
                      comment={c}
                      active={c.id === activeCommentId}
                      onActivate={() => onActivate(c.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {lastReviewedAt && !running ? (
          <p className="mt-5 text-center text-[10px] text-muted-foreground">
            Last reviewed {new Date(lastReviewedAt).toLocaleString()}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function CommentCard({
  comment,
  active,
  onActivate,
}: {
  comment: ResolvedComment;
  active: boolean;
  onActivate: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-3 transition-colors",
        active
          ? "border-brand-teal ring-1 ring-brand-teal/40"
          : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{comment.title}</p>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
            SEVERITY_STYLE[comment.severity],
          )}
        >
          {SEVERITY_LABELS[comment.severity]}
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-foreground/80">
        {comment.detail}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={onActivate}
          className="text-[11px] font-medium text-brand-teal hover:underline"
        >
          Show in document
        </button>
        {comment.tool ? (
          <Link
            href={comment.tool.href}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-brand-teal hover:underline"
          >
            {comment.tool.label}
            <ArrowUpRight className="size-3" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function EmptyAllClear() {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <GappyMascot mood="celebrate" className="size-16" />
      <p className="text-sm font-semibold">Nothing jumps out!</p>
      <p className="max-w-xs text-xs text-muted-foreground">
        Gappy didn't find anything to flag in what you've filled in so far. Keep
        going, then re-run as you add more.
      </p>
    </div>
  );
}

function CategoryIcon({ category }: { category: ReviewCategory }) {
  if (category === "strategy") return <Sparkle className="size-3" />;
  if (category === "presentation") return <Sparkles className="size-3" />;
  if (category === "typos_grammar" || category === "consistency")
    return <CircleAlert className="size-3" />;
  return <Lightbulb className="size-3" />;
}
