"use client";

import { ChevronDown, CircleCheck, CircleDot } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

// A collapsible Common App section card with a completion indicator (green check
// when complete). Controlled open/closed so the workspace can expand a section
// when a review comment points into it.

export type SectionCardState = "complete" | "in_progress" | "empty";

export function sectionDomId(slug: string): string {
  return `ca-section-${slug}`;
}

export function SectionCard({
  slug,
  title,
  commonAppName,
  blurb,
  state,
  note,
  open,
  onToggle,
  children,
}: {
  slug: string;
  title: string;
  commonAppName: string;
  blurb: string;
  state: SectionCardState;
  note: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const panelId = `${sectionDomId(slug)}-panel`;
  return (
    <section
      id={sectionDomId(slug)}
      className="scroll-mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
    >
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40"
        >
          <StatusDot state={state} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="text-sm font-semibold">{title}</span>
              {title !== commonAppName ? (
                <span className="truncate text-[11px] text-muted-foreground">
                  {commonAppName}
                </span>
              ) : null}
            </span>
            <span
              className={cn(
                "mt-0.5 block text-[11px]",
                state === "complete"
                  ? "text-brand-teal"
                  : "text-muted-foreground",
              )}
            >
              {note}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </h3>
      {open ? (
        <div id={panelId} className="border-t border-border px-4 py-5">
          <p className="mb-5 text-xs leading-relaxed text-muted-foreground">
            {blurb}
          </p>
          {children}
        </div>
      ) : null}
    </section>
  );
}

function StatusDot({ state }: { state: SectionCardState }) {
  if (state === "complete") {
    return (
      <CircleCheck
        role="img"
        className="size-5 shrink-0 text-brand-teal"
        aria-label="Complete"
      />
    );
  }
  if (state === "in_progress") {
    return (
      <CircleDot
        role="img"
        className="size-5 shrink-0 text-amber-500"
        aria-label="In progress"
      />
    );
  }
  return (
    <span
      role="img"
      className="size-5 shrink-0 rounded-full border-2 border-muted-foreground/30"
      aria-label="Not started"
    />
  );
}
