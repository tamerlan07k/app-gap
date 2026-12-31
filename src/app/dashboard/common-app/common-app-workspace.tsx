"use client";

import { FileText, ListChecks, MessageSquareText } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  type ResolvedComment,
  resolveComments,
} from "~/lib/ai/common-app/review-schema";
import { cycleConfig } from "~/lib/common-app/cycle";
import { buildDocument } from "~/lib/common-app/document";
import type { CommonAppForm } from "~/lib/common-app/form";
import {
  deterministicComments,
  reviewHash,
  sectionStatuses,
} from "~/lib/common-app/review-checks";
import type { CommonAppDataKey, SectionDef } from "~/lib/common-app/sections";
import { getSections } from "~/lib/common-app/sections";
import type { ReviewContext, WorkspaceData } from "~/lib/common-app/types";
import { cn } from "~/lib/utils";
import { saveSection } from "./actions";
import { ActivitiesSection } from "./activities-section";
import { CoursesGradesSection } from "./courses-grades-section";
import { DocumentPreview } from "./document-preview";
import { GappyMascot } from "./gappy-mascot";
import { GappyReviewer } from "./gappy-reviewer";
import { Readiness } from "./readiness";
import {
  SectionCard,
  type SectionCardState,
  sectionDomId,
} from "./section-card";
import { SectionForm } from "./section-form";
import { WritingSection } from "./writing-section";

type PanelTab = "preview" | "review" | "readiness";
type SaveState = "idle" | "saving" | "saved" | "error";

interface ReviewState {
  comments: ResolvedComment[];
  overview: string | null;
  reviewedHash: string;
}

export function CommonAppWorkspace({ data }: { data: WorkspaceData }) {
  const cycle = useMemo(() => cycleConfig(data.cycleId), [data.cycleId]);
  const sections = useMemo(() => getSections(cycle), [cycle]);

  const [form, setForm] = useState<CommonAppForm>(data.form);
  const [open, setOpen] = useState<Set<string>>(new Set(["profile"]));
  const [panelTab, setPanelTab] = useState<PanelTab>("preview");
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  const [review, setReview] = useState<ReviewState | null>(() =>
    data.storedReview
      ? {
          comments: resolveComments(data.storedReview.review.comments),
          overview: data.storedReview.review.overview || null,
          reviewedHash: data.storedReview.reviewedHash,
        }
      : null,
  );
  const [running, setRunning] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [lastReviewedAt, setLastReviewedAt] = useState<string | null>(
    data.storedReview?.createdAt ?? null,
  );

  // ── Derived review context + analysis (memoized) ──────────────────────────
  const ctx: ReviewContext = useMemo(
    () => ({
      cycleId: data.cycleId,
      form,
      activities: data.activities,
      essay: data.essay,
      additionalInfo: data.additionalInfo,
      colleges: data.colleges,
    }),
    [
      data.cycleId,
      form,
      data.activities,
      data.essay,
      data.additionalInfo,
      data.colleges,
    ],
  );

  const doc = useMemo(() => buildDocument(ctx), [ctx]);
  const statuses = useMemo(() => sectionStatuses(ctx), [ctx]);
  const currentHash = useMemo(() => reviewHash(ctx), [ctx]);

  // Deterministic (live) comments + the stored AI comments, merged and resolved
  // once so ids are unique and tool links are attached.
  const merged: ResolvedComment[] = useMemo(() => {
    const det = deterministicComments(ctx);
    const ai = review ? review.comments.map(stripResolved) : [];
    return resolveComments([...det, ...ai]);
  }, [ctx, review]);

  const statusBySlug = useMemo(() => {
    const m = new Map<string, (typeof statuses)[number]>();
    for (const s of statuses) m.set(s.slug, s);
    return m;
  }, [statuses]);

  const stale = review ? review.reviewedHash !== currentHash : false;
  const errorCount = merged.filter((c) => c.severity === "error").length;
  const suggestionCount = merged.filter(
    (c) => c.severity === "suggestion",
  ).length;
  const optionalCount = merged.filter((c) => c.severity === "optional").length;
  const allComplete = statuses.every((s) => s.complete);
  const ready = allComplete && errorCount === 0 && !!review && !stale;
  const completeCount = statuses.filter((s) => s.complete).length;

  // ── Autosave (debounced per section) ──────────────────────────────────────
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const scheduleSave = useCallback(
    (dataKey: CommonAppDataKey, values: Record<string, string>) => {
      setSaveState("saving");
      clearTimeout(timers.current[dataKey]);
      timers.current[dataKey] = setTimeout(async () => {
        const res = await saveSection(dataKey, values);
        setSaveState(res.ok ? "saved" : "error");
      }, 600);
    },
    [],
  );

  const handleFieldChange = useCallback(
    (dataKey: CommonAppDataKey, fieldId: string, value: string) => {
      setForm((prev) => {
        const nextSection = { ...prev[dataKey], [fieldId]: value };
        scheduleSave(dataKey, nextSection);
        return { ...prev, [dataKey]: nextSection };
      });
    },
    [scheduleSave],
  );

  // ── Section open/close + jump ─────────────────────────────────────────────
  const toggleSection = useCallback((slug: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }, []);

  const jumpToSection = useCallback((slug: string) => {
    setOpen((prev) => new Set(prev).add(slug));
    requestAnimationFrame(() => {
      document
        .getElementById(sectionDomId(slug))
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  // ── Comment interactions ──────────────────────────────────────────────────
  const activateComment = useCallback((id: string) => {
    setActiveCommentId(id);
    setPanelTab("preview"); // highlight + scroll in the document
  }, []);

  const onAnnotationClick = useCallback((id: string) => {
    // Clicking a highlight in the document surfaces that comment.
    setActiveCommentId(id);
  }, []);

  // ── Run review ────────────────────────────────────────────────────────────
  const runReview = useCallback(async () => {
    setRunning(true);
    setReviewError(null);
    try {
      const res = await fetch("/api/common-app/review", { method: "POST" });
      const body = (await res.json()) as {
        success?: boolean;
        review?: { overview: string; comments: ResolvedComment[] };
        reviewedHash?: string;
        error?: string;
      };
      if (!res.ok || !body.success || !body.review || !body.reviewedHash) {
        setReviewError(body.error ?? "Something went wrong. Please try again.");
        return;
      }
      setReview({
        comments: resolveComments(body.review.comments),
        overview: body.review.overview || null,
        reviewedHash: body.reviewedHash,
      });
      setLastReviewedAt(new Date().toISOString());
      setActiveCommentId(null);
      setPanelTab("review");
    } catch {
      setReviewError("Couldn't reach the server. Please try again.");
    } finally {
      setRunning(false);
    }
  }, []);

  const studentName = [
    form.profile.preferredName || form.profile.legalFirstName,
    form.profile.legalLastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-teal">
          Common App · {cycle.label}
        </p>
        <h1 className="mt-0.5 text-xl font-bold tracking-tight">
          Prepare your Common Application
        </h1>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand-teal transition-all"
              style={{
                width: `${(completeCount / statuses.length) * 100}%`,
              }}
            />
          </div>
          <span className="text-xs text-muted-foreground">
            {completeCount}/{statuses.length} sections complete
          </span>
          <SaveIndicator state={saveState} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        {/* Left: section accordion */}
        <div className="space-y-3">
          {sections.map((section) => {
            const status = statusBySlug.get(section.slug);
            const state: SectionCardState = status?.complete
              ? "complete"
              : status?.started
                ? "in_progress"
                : "empty";
            return (
              <SectionCard
                key={section.slug}
                slug={section.slug}
                title={section.label}
                commonAppName={section.commonAppName}
                blurb={section.blurb}
                state={state}
                note={status?.note ?? ""}
                open={open.has(section.slug)}
                onToggle={() => toggleSection(section.slug)}
              >
                <SectionBody
                  section={section}
                  form={form}
                  onChange={handleFieldChange}
                  data={data}
                  cycle={cycle}
                />
              </SectionCard>
            );
          })}
        </div>

        {/* Right: application panel */}
        <div className="lg:sticky lg:top-4 lg:h-[calc(100vh-7rem)]">
          <div className="flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <PanelTabs
              tab={panelTab}
              onTab={setPanelTab}
              reviewCount={merged.length}
            />
            <div className="min-h-0 flex-1">
              {panelTab === "preview" ? (
                <div className="relative h-full">
                  {activeCommentId ? (
                    <div className="pointer-events-none absolute left-3 top-14 z-10 flex items-center gap-1 rounded-full bg-brand-teal/10 px-2 py-1 text-[10px] font-medium text-brand-teal print:hidden">
                      <GappyMascot mood="pointing" className="size-7" />
                      Here
                    </div>
                  ) : null}
                  <DocumentPreview
                    doc={doc}
                    cycleLabel={cycle.label}
                    studentName={studentName}
                    annotations={merged}
                    activeCommentId={activeCommentId}
                    onAnnotationClick={onAnnotationClick}
                  />
                </div>
              ) : panelTab === "review" ? (
                <GappyReviewer
                  comments={merged}
                  overview={review?.overview ?? null}
                  hasReview={!!review}
                  stale={stale}
                  running={running}
                  error={reviewError}
                  lastReviewedAt={lastReviewedAt}
                  activeCommentId={activeCommentId}
                  onActivate={activateComment}
                  onRun={runReview}
                />
              ) : (
                <Readiness
                  statuses={statuses}
                  errorCount={errorCount}
                  suggestionCount={suggestionCount}
                  optionalCount={optionalCount}
                  requiresCoursesGrades={
                    data.colleges.filter(
                      (c) =>
                        c.status === "required" || c.status === "conditional",
                    ).length
                  }
                  unverifiedCoursesGrades={
                    data.colleges.filter((c) => c.status === "unknown").length
                  }
                  hasReview={!!review}
                  stale={stale}
                  ready={ready}
                  onJump={jumpToSection}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Drops the resolver-added fields so a stored comment can be re-resolved cleanly
// alongside the live deterministic ones (keeps ids contiguous and unique).
function stripResolved(c: ResolvedComment) {
  const { id, tool, ...rest } = c;
  void id;
  void tool;
  return rest;
}

function PanelTabs({
  tab,
  onTab,
  reviewCount,
}: {
  tab: PanelTab;
  onTab: (t: PanelTab) => void;
  reviewCount: number;
}) {
  const tabs: { id: PanelTab; label: string; icon: typeof FileText }[] = [
    { id: "preview", label: "Preview", icon: FileText },
    { id: "review", label: "Gappy review", icon: MessageSquareText },
    { id: "readiness", label: "Readiness", icon: ListChecks },
  ];
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-border px-2 py-1.5 print:hidden">
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onTab(t.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              active
                ? "bg-brand-teal/10 text-brand-teal"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            {t.label}
            {t.id === "review" && reviewCount > 0 ? (
              <span className="rounded-full bg-brand-teal/15 px-1.5 text-[10px] tabular-nums">
                {reviewCount}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  const text =
    state === "saving"
      ? "Saving…"
      : state === "saved"
        ? "Saved"
        : "Couldn't save";
  return (
    <span
      className={cn(
        "text-[11px]",
        state === "error" ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {text}
    </span>
  );
}

function SectionBody({
  section,
  form,
  onChange,
  data,
  cycle,
}: {
  section: SectionDef;
  form: CommonAppForm;
  onChange: (dataKey: CommonAppDataKey, fieldId: string, value: string) => void;
  data: WorkspaceData;
  cycle: ReturnType<typeof cycleConfig>;
}) {
  if (section.kind === "form" && section.dataKey) {
    const dataKey = section.dataKey;
    return (
      <SectionForm
        section={section}
        values={form[dataKey]}
        onChange={(fieldId, value) => onChange(dataKey, fieldId, value)}
      />
    );
  }
  if (section.kind === "activities") {
    return <ActivitiesSection activities={data.activities} cycle={cycle} />;
  }
  if (section.kind === "writing") {
    return (
      <WritingSection
        values={form.writing}
        onChange={(fieldId, value) => onChange("writing", fieldId, value)}
        essay={data.essay}
        additionalInfo={data.additionalInfo}
        cycle={cycle}
      />
    );
  }
  // courses_grades
  return (
    <CoursesGradesSection
      values={form.courses_grades}
      onChange={(fieldId, value) => onChange("courses_grades", fieldId, value)}
      colleges={data.colleges}
    />
  );
}
