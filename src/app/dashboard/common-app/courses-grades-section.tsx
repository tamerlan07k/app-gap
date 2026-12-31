"use client";

import {
  CircleHelp,
  ExternalLink,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Gappy } from "~/components/gappy/gappy";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import type {
  CollegeRequirementDTO,
  RequirementStatus,
} from "~/lib/common-app/types";
import { DEFAULT_GAPPY } from "~/lib/gappy";
import { cn } from "~/lib/utils";

// Courses & Grades — the only section driven by the student's specific college
// list. It never assumes: a college with no verified requirement is shown as
// "needs verification", never "not required". When at least one college requires
// (or conditionally requires) the section, Gappy flags it and the self-report
// editor is emphasized.

interface Entry {
  id: string;
  grade: string;
  subject: string;
  title: string;
  /** Course level — Regular / Honors / AP / IB / Dual enrollment, etc. */
  level: string;
  /** Schedule — Full year / Semester / Trimester / Quarter. */
  term: string;
  result: string;
  /** Legacy field kept so older entries' data is never dropped on save. */
  credits: string;
}

// The four high-school years, in order. Grade 12 may include in-progress or
// planned courses — the Common App expects those too.
const GRADES: { value: string; label: string }[] = [
  { value: "9", label: "Grade 9" },
  { value: "10", label: "Grade 10" },
  { value: "11", label: "Grade 11" },
  { value: "12", label: "Grade 12 (incl. in-progress / planned)" },
];

const LEVEL_OPTIONS = [
  "Regular",
  "College Prep",
  "Honors",
  "Accelerated",
  "AP",
  "IB",
  "Dual enrollment",
  "Other",
];

const TERM_OPTIONS = ["Full year", "Semester", "Trimester", "Quarter"];

function parseEntries(raw: string | undefined): Entry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
      .map((e, i) => ({
        id: typeof e.id === "string" ? e.id : `e${i}`,
        grade: String(e.grade ?? ""),
        subject: String(e.subject ?? ""),
        title: String(e.title ?? ""),
        level: String(e.level ?? ""),
        term: String(e.term ?? ""),
        result: String(e.result ?? ""),
        credits: String(e.credits ?? ""),
      }));
  } catch {
    return [];
  }
}

const STATUS_META: Record<
  RequirementStatus,
  { label: string; className: string }
> = {
  required: {
    label: "Required",
    className: "bg-destructive/10 text-destructive",
  },
  conditional: {
    label: "Conditional",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  },
  not_required: {
    label: "Not required",
    className: "bg-brand-teal/10 text-brand-teal",
  },
  unknown: {
    label: "Needs verification",
    className: "bg-muted text-muted-foreground",
  },
};

export function CoursesGradesSection({
  values,
  onChange,
  colleges,
}: {
  values: Record<string, string>;
  onChange: (fieldId: string, value: string) => void;
  colleges: CollegeRequirementDTO[];
}) {
  const entries = useMemo(() => parseEntries(values.entries), [values.entries]);

  const counts = useMemo(() => {
    const c = { required: 0, conditional: 0, not_required: 0, unknown: 0 };
    for (const col of colleges) c[col.status] += 1;
    return c;
  }, [colleges]);

  const anyRequired = counts.required + counts.conditional > 0;

  const setEntries = (next: Entry[]) => {
    onChange("entries", JSON.stringify(next));
  };
  const updateEntry = (id: string, patch: Partial<Entry>) => {
    setEntries(entries.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };
  const addEntry = (grade: string) => {
    setEntries([
      ...entries,
      {
        id: `e${Date.now()}`,
        grade,
        subject: "",
        title: "",
        level: "",
        term: "",
        result: "",
        credits: "",
      },
    ]);
  };
  const removeEntry = (id: string) => {
    setEntries(entries.filter((e) => e.id !== id));
  };

  return (
    <div className="space-y-5">
      {/* Gappy requirement notice */}
      <RequirementNotice
        anyRequired={anyRequired}
        counts={counts}
        hasColleges={colleges.length > 0}
      />

      {/* Per-college status */}
      {colleges.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-foreground">
            Your college list
          </p>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {colleges.map((c) => {
              const meta = STATUS_META[c.status];
              return (
                <li
                  key={c.collegeId}
                  className="flex items-center justify-between gap-3 px-3 py-2"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/colleges/${c.slug}`}
                      className="truncate text-sm font-medium hover:text-brand-teal hover:underline"
                    >
                      {c.name}
                    </Link>
                    {c.conditions ? (
                      <p className="text-[11px] text-muted-foreground">
                        {c.conditions}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium",
                        meta.className,
                      )}
                    >
                      {meta.label}
                    </span>
                    {c.sourceUrl ? (
                      <a
                        href={c.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Source"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {counts.unknown > 0 ? (
            <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
              <CircleHelp className="mt-px size-3.5 shrink-0" />
              <span>
                "Needs verification" means AppGap hasn't confirmed this
                college's requirement for the current cycle from an
                authoritative source — check the college's own application
                instructions before deciding to skip this section.
              </span>
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Add colleges in{" "}
          <Link
            href="/dashboard/colleges"
            className="font-medium text-brand-teal hover:underline"
          >
            My Colleges
          </Link>{" "}
          and AppGap will check each one's Courses & Grades requirement here.
        </p>
      )}

      {/* Self-report editor — organized BY GRADE (9–12), which mirrors how the
          Common App's Courses & Grades section collects them. */}
      <div className="space-y-3">
        <div>
          <p className="text-sm font-semibold">
            Self-reported courses & grades
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Add your courses under each year. Include senior-year courses that
            are in progress or planned. Your original entries are never changed.
          </p>
        </div>
        {GRADES.map((g) => (
          <GradeGroup
            key={g.value}
            grade={g}
            entries={entries.filter((e) => e.grade === g.value)}
            onAdd={() => addEntry(g.value)}
            onUpdate={updateEntry}
            onRemove={removeEntry}
          />
        ))}
      </div>
    </div>
  );
}

function GradeGroup({
  grade,
  entries,
  onAdd,
  onUpdate,
  onRemove,
}: {
  grade: { value: string; label: string };
  entries: Entry[];
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<Entry>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="rounded-xl border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <p className="text-sm font-semibold">{grade.label}</p>
        <Button type="button" variant="outline" size="sm" onClick={onAdd}>
          <Plus />
          Add course
        </Button>
      </div>
      {entries.length === 0 ? (
        <p className="px-3 py-3 text-xs text-muted-foreground">
          No courses added for {grade.label.toLowerCase()} yet.
        </p>
      ) : (
        <div className="space-y-2 p-2.5">
          {entries.map((e) => (
            <div
              key={e.id}
              className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-2.5 sm:grid-cols-[1fr_1fr_auto]"
            >
              <Input
                value={e.title}
                placeholder="Course title"
                maxLength={100}
                aria-label="Course title"
                className="sm:col-span-2"
                onChange={(ev) => onUpdate(e.id, { title: ev.target.value })}
              />
              <Input
                value={e.subject}
                placeholder="Subject (e.g. Mathematics)"
                maxLength={60}
                aria-label="Subject"
                onChange={(ev) => onUpdate(e.id, { subject: ev.target.value })}
              />
              <select
                value={e.level}
                onChange={(ev) => onUpdate(e.id, { level: ev.target.value })}
                aria-label="Course level"
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm dark:bg-input/30"
              >
                <option value="">Level…</option>
                {LEVEL_OPTIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => onRemove(e.id)}
                  aria-label="Remove course"
                  className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <select
                value={e.term}
                onChange={(ev) => onUpdate(e.id, { term: ev.target.value })}
                aria-label="Course schedule"
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm dark:bg-input/30"
              >
                <option value="">Schedule…</option>
                {TERM_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <Input
                value={e.result}
                placeholder="Final grade"
                maxLength={10}
                aria-label="Final grade"
                onChange={(ev) => onUpdate(e.id, { result: ev.target.value })}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RequirementNotice({
  anyRequired,
  counts,
  hasColleges,
}: {
  anyRequired: boolean;
  counts: { required: number; conditional: number; unknown: number };
  hasColleges: boolean;
}) {
  let tone: "warn" | "caution" | "good" = "good";
  let message: string;

  if (!hasColleges) {
    tone = "caution";
    message =
      "Add colleges to your list and I'll tell you exactly which ones require the Courses & Grades section.";
  } else if (anyRequired) {
    tone = "warn";
    const n = counts.required + counts.conditional;
    message = `${n} college${n === 1 ? "" : "s"} on your list require${n === 1 ? "s" : ""} the Common App Courses & Grades section. Make sure you complete it before submitting.`;
  } else if (counts.unknown > 0) {
    tone = "caution";
    message = `I couldn't verify the Courses & Grades requirement for ${counts.unknown} college${counts.unknown === 1 ? "" : "s"} on your list. Don't assume it's optional — check their application instructions.`;
  } else {
    tone = "good";
    message =
      "Good news! None of the colleges on your current list require the Common App Courses & Grades section.";
  }

  const toneStyles = {
    warn: "border-destructive/30 bg-destructive/5",
    caution: "border-amber-500/30 bg-amber-500/5",
    good: "border-brand-teal/30 bg-brand-teal/5",
  } as const;

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3.5",
        toneStyles[tone],
      )}
    >
      <Gappy
        config={DEFAULT_GAPPY}
        blink={false}
        title="Gappy"
        className="size-10 shrink-0"
      />
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xs font-semibold">
          {tone === "warn" ? (
            <TriangleAlert className="size-3.5 text-destructive" />
          ) : null}
          Gappy
        </p>
        <p className="mt-0.5 text-sm leading-snug text-foreground/90">
          {message}
        </p>
      </div>
    </div>
  );
}
