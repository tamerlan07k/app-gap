"use client";

import {
  ArrowUpRight,
  CircleAlert,
  Lightbulb,
  MessageCircle,
  PartyPopper,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  buildGappyComments,
  type GappyComment,
  type GappyCommentMood,
  type GappyTone,
} from "~/lib/rec-letters/gappy-comments";
import type { Recommender, RecommenderPacket } from "~/lib/rec-letters/types";
import { cn } from "~/lib/utils";
import { GappyMascot } from "../common-app/gappy-mascot";

// Gappy's pointers as dismissible floating SIDE COMMENTS (not a fixed panel). The
// animated mascot sits in the bottom-right corner; his current pointers stack
// above him as little speech bubbles, each with an X to dismiss. Dismissals are
// remembered (localStorage) so a pointer the student waves off stays gone. When
// everything's dismissed, only the mascot remains — clicking him brings the
// pointers back. The comment set is recomputed deterministically from the current
// recommender list, so advice updates the moment the student changes it.

const STORAGE_KEY = "appgap:recletters:dismissed";
const MAX_VISIBLE = 3;

const TONE_STYLE: Record<
  GappyTone,
  { accent: string; icon: typeof Lightbulb }
> = {
  warning: { accent: "text-amber-600 dark:text-amber-400", icon: CircleAlert },
  nudge: { accent: "text-sky-600 dark:text-sky-400", icon: Sparkles },
  tip: { accent: "text-brand-teal", icon: Lightbulb },
  praise: { accent: "text-brand-teal", icon: PartyPopper },
};

const IDLE_CYCLE: GappyCommentMood[] = ["idle", "talking", "idle", "pointing"];

export function GappySideComments({
  recommenders,
  packet,
}: {
  recommenders: Recommender[];
  packet: RecommenderPacket;
}) {
  const comments = useMemo(
    () => buildGappyComments(recommenders, packet),
    [recommenders, packet],
  );

  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [cycle, setCycle] = useState(0);

  // Load dismissed ids once on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setDismissed(new Set(JSON.parse(raw) as string[]));
    } catch {
      // ignore unreadable storage
    }
    setHydrated(true);
  }, []);

  // Persist dismissed ids whenever they change (after hydration).
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...dismissed]));
    } catch {
      // ignore unwritable storage
    }
  }, [dismissed, hydrated]);

  // Keep Gappy lively while idle.
  useEffect(() => {
    const t = setInterval(
      () => setCycle((c) => (c + 1) % IDLE_CYCLE.length),
      3200,
    );
    return () => clearInterval(t);
  }, []);

  const visible = comments.filter((c) => !dismissed.has(c.id));
  const shown = open ? visible.slice(0, MAX_VISIBLE) : [];
  const hiddenCount = visible.length - shown.length;

  // Gappy leans into whatever's most pressing right now (the top bubble), else a
  // gentle idle cycle — so he's expressive without any hover handling.
  const mood: GappyCommentMood = shown[0]?.mood ?? IDLE_CYCLE[cycle];

  function dismiss(id: string) {
    setDismissed((prev) => new Set(prev).add(id));
  }

  function toggle() {
    // If everything is dismissed, bring the pointers back; otherwise collapse/expand.
    if (visible.length === 0) {
      setDismissed(new Set());
      setOpen(true);
    } else {
      setOpen((v) => !v);
    }
  }

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col items-end gap-2">
      {/* Comment bubbles, newest concerns first, stacked above the mascot. */}
      {shown.map((c) => (
        <CommentBubble key={c.id} comment={c} onDismiss={() => dismiss(c.id)} />
      ))}

      {open && hiddenCount > 0 ? (
        <span className="pointer-events-auto rounded-full bg-card/90 px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-sm backdrop-blur">
          +{hiddenCount} more pointer{hiddenCount === 1 ? "" : "s"}
        </span>
      ) : null}

      {/* The mascot "handle" — always present, toggles the pointers. */}
      <button
        type="button"
        onClick={toggle}
        title={
          visible.length === 0
            ? "Show Gappy's pointers"
            : open
              ? "Hide Gappy's pointers"
              : "Show Gappy's pointers"
        }
        className="pointer-events-auto relative flex items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-3 shadow-lg transition-transform hover:scale-[1.03]"
      >
        <span className="animate-mascot-sway">
          <GappyMascot mood={mood} className="size-9" title="Gappy" />
        </span>
        <span className="text-xs font-semibold">
          {visible.length === 0 ? "Ask Gappy" : "Gappy's pointers"}
        </span>
        {!open && visible.length > 0 ? (
          <span className="flex size-5 items-center justify-center rounded-full bg-brand-teal text-[10px] font-bold text-white">
            {visible.length}
          </span>
        ) : visible.length === 0 ? (
          <MessageCircle className="size-3.5 text-muted-foreground" />
        ) : null}
      </button>
    </div>
  );
}

function CommentBubble({
  comment,
  onDismiss,
}: {
  comment: GappyComment;
  onDismiss: () => void;
}) {
  const style = TONE_STYLE[comment.tone];
  const Icon = style.icon;
  return (
    <div className="animate-fade-up pointer-events-auto w-full rounded-2xl border border-border bg-card p-3 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Icon className={cn("size-4 shrink-0", style.accent)} />
          {comment.title}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss pointer"
          className="-mr-1 -mt-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-foreground/80">
        {comment.detail}
      </p>
      {comment.cta ? (
        <Link
          href={comment.cta.href}
          className="mt-2 inline-flex items-center gap-0.5 text-[11px] font-medium text-brand-teal hover:underline"
        >
          {comment.cta.label}
          <ArrowUpRight className="size-3" />
        </Link>
      ) : null}
    </div>
  );
}
