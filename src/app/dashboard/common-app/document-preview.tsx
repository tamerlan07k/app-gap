"use client";

import { ChevronLeft, ChevronRight, Minus, Plus, Printer } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppGapLogo } from "~/components/logo";
import { Button } from "~/components/ui/button";
import type { ResolvedComment } from "~/lib/ai/common-app/review-schema";
import { COMMON_APP_DISCLAIMER } from "~/lib/common-app/cycle";
import type { DocRow, DocSection } from "~/lib/common-app/document";
import { cn } from "~/lib/utils";

// The live document preview: a paginated, watermarked, zoomable, exportable view
// of the assembled application. One page per Common App section plus a cover.
// When `annotations` are supplied (Gappy review mode), matching fields/quotes are
// highlighted and clickable; `activeCommentId` scrolls to and pulses one.

const ZOOM_STEPS = [0.5, 0.65, 0.8, 1, 1.15, 1.3];

export function DocumentPreview({
  doc,
  cycleLabel,
  studentName,
  annotations,
  activeCommentId,
  onAnnotationClick,
}: {
  doc: DocSection[];
  cycleLabel: string;
  studentName: string;
  annotations?: ResolvedComment[];
  activeCommentId?: string | null;
  onAnnotationClick?: (id: string) => void;
}) {
  const [zoomIdx, setZoomIdx] = useState(3); // 1.0
  const [page, setPage] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);

  const zoom = ZOOM_STEPS[zoomIdx];
  const pageCount = doc.length + 1; // +1 cover

  // Index annotations by anchor key for fast lookup while rendering.
  const annoByKey = useMemo(() => {
    const m = new Map<string, ResolvedComment[]>();
    for (const a of annotations ?? []) {
      const key = anchorKey(a.anchor.sectionSlug, a.anchor.fieldId ?? null);
      const list = m.get(key) ?? [];
      list.push(a);
      m.set(key, list);
    }
    return m;
  }, [annotations]);

  const goToPage = useCallback((i: number) => {
    const clamped = Math.max(0, Math.min(i, pageRefs.current.length - 1));
    pageRefs.current[clamped]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    setPage(clamped);
  }, []);

  // Track the page nearest the top of the viewport as the user scrolls freely.
  const onScroll = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const top = vp.scrollTop;
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    pageRefs.current.forEach((el, i) => {
      if (!el) return;
      const d = Math.abs(el.offsetTop - top);
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
    setPage(nearest);
  }, []);

  // When a comment is activated, jump to its section page and scroll the exact
  // highlight into view.
  useEffect(() => {
    if (!activeCommentId) return;
    const a = (annotations ?? []).find((c) => c.id === activeCommentId);
    if (!a) return;
    const el = document.getElementById(markDomId(activeCommentId));
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      // Fall back to the section page.
      const idx = doc.findIndex((s) => s.slug === a.anchor.sectionSlug);
      if (idx >= 0) goToPage(idx + 1);
    }
  }, [activeCommentId, annotations, doc, goToPage]);

  return (
    <div className="flex h-full flex-col">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 print:hidden">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Zoom out"
            disabled={zoomIdx === 0}
            onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
          >
            <Minus className="size-3.5" />
          </Button>
          <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Zoom in"
            disabled={zoomIdx === ZOOM_STEPS.length - 1}
            onClick={() =>
              setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))
            }
          >
            <Plus className="size-3.5" />
          </Button>
        </div>

        <div className="mx-1 h-5 w-px bg-border" />

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => goToPage(page - 1)}
          >
            <ChevronLeft className="size-3.5" />
          </Button>
          <span className="min-w-20 text-center text-xs tabular-nums text-muted-foreground">
            Page {page + 1} / {pageCount}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Next page"
            disabled={page >= pageCount - 1}
            onClick={() => goToPage(page + 1)}
          >
            <ChevronRight className="size-3.5" />
          </Button>
        </div>

        <div className="ml-auto">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="size-3.5" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Scrollable page viewport */}
      <div
        ref={viewportRef}
        onScroll={onScroll}
        className="ca-preview-viewport min-h-0 flex-1 overflow-auto bg-muted/40 px-4 py-6"
      >
        <div
          className="ca-print-root mx-auto flex flex-col items-center gap-6"
          style={{ "--ca-zoom": zoom } as CSSProperties}
        >
          {/* Cover page */}
          <PreviewPage
            index={0}
            total={pageCount}
            registerRef={(el) => {
              pageRefs.current[0] = el;
            }}
          >
            <div className="flex h-full flex-col items-center justify-center text-center">
              <AppGapLogo className="mb-4 h-12 w-auto" />
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-teal">
                AppGap · Common App Preview
              </p>
              <h1 className="mt-2 text-2xl font-bold">
                {studentName || "Your application"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {cycleLabel} application cycle
              </p>
              <p className="mt-10 max-w-md text-[11px] leading-relaxed text-muted-foreground">
                {COMMON_APP_DISCLAIMER}
              </p>
            </div>
          </PreviewPage>

          {/* Section pages */}
          {doc.map((section, i) => (
            <PreviewPage
              key={section.slug}
              index={i + 1}
              total={pageCount}
              registerRef={(el) => {
                pageRefs.current[i + 1] = el;
              }}
            >
              <SectionPageBody
                section={section}
                annoByKey={annoByKey}
                activeCommentId={activeCommentId ?? null}
                onAnnotationClick={onAnnotationClick}
              />
            </PreviewPage>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Page shell (letter aspect + watermark) ──────────────────────────────────

function PreviewPage({
  index,
  total,
  registerRef,
  children,
}: {
  index: number;
  total: number;
  registerRef: (el: HTMLDivElement | null) => void;
  children: ReactNode;
}) {
  return (
    <div
      ref={registerRef}
      data-page={index}
      className="ca-page relative w-[816px] max-w-full shrink-0 bg-white px-16 pb-16 pt-14 text-[#1b2733] shadow-md"
      style={{ minHeight: "1056px" }}
    >
      {/* Watermark — consistent top-right on every page, faint, undistorted,
          and part of the printed output (it's inside .ca-print-root). */}
      <div
        className="pointer-events-none absolute right-8 top-8 flex items-center gap-1.5 opacity-[0.08] select-none"
        aria-hidden
      >
        <AppGapLogo className="h-6 w-auto" />
        <span className="text-sm font-bold tracking-tight">AppGap</span>
      </div>
      {children}
      {/* Footer — consistent on every page, prints with the document. */}
      <div className="pointer-events-none absolute inset-x-16 bottom-7 flex items-center justify-between border-t border-[#e2e8f0] pt-2 text-[9px] uppercase tracking-wider text-[#8a96a6] select-none">
        <span>AppGap · Common Application preview</span>
        <span>
          Page {index + 1} of {total}
        </span>
      </div>
    </div>
  );
}

// ─── Section body ─────────────────────────────────────────────────────────────

function SectionPageBody({
  section,
  annoByKey,
  activeCommentId,
  onAnnotationClick,
}: {
  section: DocSection;
  annoByKey: Map<string, ResolvedComment[]>;
  activeCommentId: string | null;
  onAnnotationClick?: (id: string) => void;
}) {
  return (
    <div>
      <div className="mb-5 border-b-2 border-[#1b2733] pb-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#2BA3B8]">
          Common Application
        </p>
        <h2 className="text-lg font-bold">{section.commonAppName}</h2>
      </div>

      {section.empty ? (
        <p className="text-sm italic text-[#6b7a8f]">Not completed yet.</p>
      ) : (
        <div className="space-y-5">
          {section.blocks.map((block) => (
            <div key={block.id}>
              {block.title ? (
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5a6b]">
                  {block.title}
                </p>
              ) : null}
              <dl className="grid grid-cols-[minmax(8rem,10rem)_1fr] gap-x-4 gap-y-1 text-[13px]">
                {block.rows.map((row) => (
                  <Row
                    key={row.fieldId}
                    sectionSlug={section.slug}
                    row={row}
                    annoByKey={annoByKey}
                    activeCommentId={activeCommentId}
                    onAnnotationClick={onAnnotationClick}
                  />
                ))}
              </dl>
            </div>
          ))}

          {section.activities ? (
            <ActivitiesDoc
              slug={section.slug}
              activities={section.activities}
              annoByKey={annoByKey}
              activeCommentId={activeCommentId}
              onAnnotationClick={onAnnotationClick}
            />
          ) : null}

          {section.essay ? (
            <EssayDoc
              slug={section.slug}
              title={section.essay.title}
              content={section.essay.content}
              annoByKey={annoByKey}
              activeCommentId={activeCommentId}
              onAnnotationClick={onAnnotationClick}
            />
          ) : null}

          {section.additionalInfo?.trim() ? (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5a6b]">
                Additional information
              </p>
              <HighlightText
                text={section.additionalInfo}
                comments={annoByKey.get(
                  anchorKey(section.slug, "additionalInfo"),
                )}
                activeCommentId={activeCommentId}
                onAnnotationClick={onAnnotationClick}
                className="whitespace-pre-wrap text-[13px] leading-relaxed"
              />
            </div>
          ) : null}

          {section.challenges?.trim() ? (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5a6b]">
                Challenges and circumstances
              </p>
              <HighlightText
                text={section.challenges}
                comments={annoByKey.get(anchorKey(section.slug, "challenges"))}
                activeCommentId={activeCommentId}
                onAnnotationClick={onAnnotationClick}
                className="whitespace-pre-wrap text-[13px] leading-relaxed"
              />
            </div>
          ) : null}

          {section.courseEntries && section.courseEntries.length > 0 ? (
            <CoursesTable entries={section.courseEntries} />
          ) : null}

          {section.colleges && section.colleges.length > 0 ? (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5a6b]">
                College requirements
              </p>
              <ul className="space-y-0.5 text-[12px]">
                {section.colleges.map((c) => (
                  <li key={c.collegeId} className="flex justify-between gap-3">
                    <span>{c.name}</span>
                    <span className="text-[#6b7a8f]">
                      {c.status === "required"
                        ? "Courses & Grades required"
                        : c.status === "conditional"
                          ? "Conditional"
                          : c.status === "not_required"
                            ? "Not required"
                            : "Needs verification"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function Row({
  sectionSlug,
  row,
  annoByKey,
  activeCommentId,
  onAnnotationClick,
}: {
  sectionSlug: string;
  row: DocRow;
  annoByKey: Map<string, ResolvedComment[]>;
  activeCommentId: string | null;
  onAnnotationClick?: (id: string) => void;
}) {
  const comments = annoByKey.get(anchorKey(sectionSlug, row.fieldId));
  return (
    <>
      <dt className="text-[#6b7a8f]">{row.label}</dt>
      <dd className="font-medium">
        <HighlightText
          text={row.value}
          comments={comments}
          activeCommentId={activeCommentId}
          onAnnotationClick={onAnnotationClick}
        />
      </dd>
    </>
  );
}

function ActivitiesDoc({
  slug,
  activities,
  annoByKey,
  activeCommentId,
  onAnnotationClick,
}: {
  slug: string;
  activities: NonNullable<DocSection["activities"]>;
  annoByKey: Map<string, ResolvedComment[]>;
  activeCommentId: string | null;
  onAnnotationClick?: (id: string) => void;
}) {
  return (
    <ol className="space-y-2.5">
      {activities.map((a, i) => (
        <li key={a.id} className="text-[13px]">
          <p className="font-semibold">
            {i + 1}. {a.name}
            {a.leadershipRole ? (
              <span className="font-normal text-[#4e5a6b]">
                {" "}
                — {a.leadershipRole}
              </span>
            ) : null}
          </p>
          {a.description ? (
            <HighlightText
              text={a.description}
              comments={annoByKey.get(anchorKey(slug, `activity-${i}`))}
              activeCommentId={activeCommentId}
              onAnnotationClick={onAnnotationClick}
              className="text-[#1b2733]"
            />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function EssayDoc({
  slug,
  title,
  content,
  annoByKey,
  activeCommentId,
  onAnnotationClick,
}: {
  slug: string;
  title: string;
  content: string;
  annoByKey: Map<string, ResolvedComment[]>;
  activeCommentId: string | null;
  onAnnotationClick?: (id: string) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5a6b]">
        {title}
      </p>
      <HighlightText
        text={content}
        comments={annoByKey.get(anchorKey(slug, "essay"))}
        activeCommentId={activeCommentId}
        onAnnotationClick={onAnnotationClick}
        className="whitespace-pre-wrap text-[13px] leading-relaxed"
      />
    </div>
  );
}

// ─── Courses & Grades table (by grade) ───────────────────────────────────────

type CourseEntryView = NonNullable<DocSection["courseEntries"]>[number];

function CoursesTable({ entries }: { entries: CourseEntryView[] }) {
  const known = ["9", "10", "11", "12"];
  const groups: { key: string; label: string; rows: CourseEntryView[] }[] = [
    ...known.map((g) => ({
      key: g,
      label: `Grade ${g}`,
      rows: entries.filter((e) => e.grade === g),
    })),
    {
      key: "other",
      label: "Other",
      rows: entries.filter((e) => !known.includes(e.grade)),
    },
  ];
  return (
    <div className="space-y-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-[#4e5a6b]">
        Courses & grades
      </p>
      {groups.map((grp) =>
        grp.rows.length === 0 ? null : (
          <div key={grp.key}>
            <p className="mb-1 text-[11px] font-semibold text-[#1b2733]">
              {grp.label}
            </p>
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[#cbd5e1] text-left text-[10px] uppercase tracking-wide text-[#6b7a8f]">
                  <th className="py-1 pr-2 font-semibold">Course</th>
                  <th className="py-1 pr-2 font-semibold">Subject</th>
                  <th className="py-1 pr-2 font-semibold">Level</th>
                  <th className="py-1 pr-2 font-semibold">Schedule</th>
                  <th className="py-1 font-semibold">Grade</th>
                </tr>
              </thead>
              <tbody>
                {grp.rows.map((e) => (
                  <tr
                    key={
                      e.id || `${grp.key}-${e.title}-${e.subject}-${e.result}`
                    }
                    className="border-b border-[#eef2f6] align-top"
                  >
                    <td className="py-1 pr-2 font-medium">{e.title || "—"}</td>
                    <td className="py-1 pr-2">{e.subject || "—"}</td>
                    <td className="py-1 pr-2">{e.level || "—"}</td>
                    <td className="py-1 pr-2">{e.term || "—"}</td>
                    <td className="py-1">{e.result || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      )}
    </div>
  );
}

// ─── Highlighting ───────────────────────────────────────────────────────────
// Renders text, wrapping any comment's verbatim `quote` in a clickable mark. If a
// comment has no quote, the whole value gets a subtle field-level highlight.

function HighlightText({
  text,
  comments,
  activeCommentId,
  onAnnotationClick,
  className,
}: {
  text: string;
  comments?: ResolvedComment[];
  activeCommentId: string | null;
  onAnnotationClick?: (id: string) => void;
  className?: string;
}) {
  if (!comments || comments.length === 0) {
    return <span className={className}>{text}</span>;
  }

  // Quote-anchored comments highlight their exact span; field-level comments
  // (no quote) wrap the whole value.
  const quoted = comments.filter((c) => c.anchor.quote?.trim());
  const fieldLevel = comments.filter((c) => !c.anchor.quote?.trim());

  let body: ReactNode = text;
  if (quoted.length > 0) {
    body = renderWithQuotes(text, quoted, activeCommentId, onAnnotationClick);
  }

  if (fieldLevel.length > 0) {
    const first = fieldLevel[0];
    const active = first.id === activeCommentId;
    return (
      <span
        id={markDomId(first.id)}
        className={cn(
          "rounded bg-amber-200/60 px-0.5 transition-colors",
          active && "ca-anno-active bg-amber-300",
          className,
        )}
      >
        {body}
      </span>
    );
  }

  return <span className={className}>{body}</span>;
}

function renderWithQuotes(
  text: string,
  comments: ResolvedComment[],
  activeCommentId: string | null,
  onAnnotationClick?: (id: string) => void,
): ReactNode {
  // Find the first occurrence of each quote; build non-overlapping segments.
  type Hit = { start: number; end: number; comment: ResolvedComment };
  const hits: Hit[] = [];
  for (const c of comments) {
    const q = c.anchor.quote?.trim();
    if (!q) continue;
    const idx = text.indexOf(q);
    if (idx < 0) continue;
    hits.push({ start: idx, end: idx + q.length, comment: c });
  }
  hits.sort((a, b) => a.start - b.start);

  const out: ReactNode[] = [];
  let cursor = 0;
  let key = 0;
  for (const hit of hits) {
    if (hit.start < cursor) continue; // skip overlaps
    if (hit.start > cursor) {
      out.push(<span key={key++}>{text.slice(cursor, hit.start)}</span>);
    }
    const active = hit.comment.id === activeCommentId;
    out.push(
      <button
        type="button"
        key={key++}
        id={markDomId(hit.comment.id)}
        onClick={() => onAnnotationClick?.(hit.comment.id)}
        className={cn(
          "cursor-pointer rounded bg-amber-200/70 px-0.5 align-baseline transition-colors",
          active && "ca-anno-active bg-amber-300",
        )}
      >
        {text.slice(hit.start, hit.end)}
      </button>,
    );
    cursor = hit.end;
  }
  if (cursor < text.length) {
    out.push(<span key={key++}>{text.slice(cursor)}</span>);
  }
  return out;
}

// ─── Anchor helpers ───────────────────────────────────────────────────────────

function anchorKey(slug: string, fieldId: string | null): string {
  return `${slug}:${fieldId ?? "_"}`;
}

function markDomId(commentId: string): string {
  return `ca-mark-${commentId}`;
}
