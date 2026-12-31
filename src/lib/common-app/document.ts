// Pure builder that turns the assembled Common App data into a structured
// DOCUMENT MODEL: ordered sections → blocks → rows. Both the visual preview and
// the AI review's text serialization read this one model, so what Gappy reviews
// is exactly what the student sees in the preview.
//
// No React, no DB. Values are rendered to display strings here (select/radio
// codes → their labels, dates formatted), so the preview and the serialized
// prompt never show raw codes.

import { cycleConfig } from "./cycle";
import { isFieldVisible } from "./form";
import type { FieldDef } from "./sections";
import { getSections } from "./sections";
import type { ReviewContext } from "./types";

export interface DocRow {
  fieldId: string;
  label: string;
  value: string;
}

export type DocBlockKind =
  | "rows"
  | "activities"
  | "essay"
  | "additional_info"
  | "courses_grades";

export interface DocBlock {
  id: string;
  title: string;
  kind: DocBlockKind;
  rows: DocRow[];
}

export interface DocSection {
  slug: string;
  title: string;
  commonAppName: string;
  /** True when the section has no content to show yet. */
  empty: boolean;
  blocks: DocBlock[];
  /** Special payloads the renderer needs beyond rows. */
  activities?: ReviewContext["activities"];
  essay?: ReviewContext["essay"];
  additionalInfo?: string;
  /** Optional "Challenges and Circumstances" response (Writing section). */
  challenges?: string;
  colleges?: ReviewContext["colleges"];
  /** Self-reported courses, grouped for the by-grade Courses & Grades table. */
  courseEntries?: CourseEntry[];
}

/** Map a stored value to its display string using the field's options/type. */
export function displayValue(field: FieldDef, value: string): string {
  if (!value) return "";
  if (field.options) {
    return field.options.find((o) => o.value === value)?.label ?? value;
  }
  if (field.type === "date") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }
  }
  return value;
}

export function buildDocument(ctx: ReviewContext): DocSection[] {
  const cycle = cycleConfig(ctx.cycleId);
  const sections = getSections(cycle);
  const out: DocSection[] = [];

  for (const section of sections) {
    if (section.kind === "form" && section.dataKey) {
      const values = ctx.form[section.dataKey];
      const blocks: DocBlock[] = [];
      for (const group of section.groups) {
        const rows: DocRow[] = [];
        for (const field of group.fields) {
          if (!isFieldVisible(field, values)) continue;
          const v = (values[field.id] ?? "").trim();
          if (!v) continue;
          rows.push({
            fieldId: field.id,
            label: field.label,
            value: displayValue(field, v),
          });
        }
        if (rows.length > 0) {
          blocks.push({ id: group.id, title: group.title, kind: "rows", rows });
        }
      }
      out.push({
        slug: section.slug,
        title: section.label,
        commonAppName: section.commonAppName,
        empty: blocks.length === 0,
        blocks,
      });
      continue;
    }

    if (section.kind === "activities") {
      out.push({
        slug: section.slug,
        title: section.label,
        commonAppName: section.commonAppName,
        empty: ctx.activities.length === 0,
        blocks: [],
        activities: ctx.activities,
      });
      continue;
    }

    if (section.kind === "writing") {
      const promptId = ctx.form.writing.personalEssayPrompt ?? "";
      const challenges = (ctx.form.writing.challenges ?? "").trim();
      const empty = !ctx.essay && !ctx.additionalInfo.trim() && !challenges;
      out.push({
        slug: section.slug,
        title: section.label,
        commonAppName: section.commonAppName,
        empty,
        blocks: promptId
          ? [
              {
                id: "prompt",
                title: "Personal essay prompt",
                kind: "rows",
                rows: [
                  {
                    fieldId: "personalEssayPrompt",
                    label: "Prompt",
                    value: promptLabel(promptId),
                  },
                ],
              },
            ]
          : [],
        essay: ctx.essay,
        additionalInfo: ctx.additionalInfo,
        challenges,
      });
      continue;
    }

    // courses_grades
    const entries = parseCourseEntries(ctx.form.courses_grades.entries);
    out.push({
      slug: section.slug,
      title: section.label,
      commonAppName: section.commonAppName,
      empty: entries.length === 0 && ctx.colleges.length === 0,
      blocks: [],
      courseEntries: entries,
      colleges: ctx.colleges,
    });
  }

  return out;
}

export interface CourseEntry {
  /** Stable id from the editor (used as a render key); may be empty for legacy rows. */
  id: string;
  grade: string;
  subject: string;
  title: string;
  /** Course level, e.g. Regular / Honors / AP / IB / Dual enrollment. */
  level: string;
  /** Schedule/term, e.g. Full year / Semester / Trimester / Quarter. */
  term: string;
  result: string;
  credits: string;
}

export function parseCourseEntries(raw: string | undefined): CourseEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((e: Record<string, unknown>) => ({
      id: typeof e?.id === "string" ? e.id : "",
      grade: String(e?.grade ?? ""),
      subject: String(e?.subject ?? ""),
      title: String(e?.title ?? ""),
      // level/term are new (2026 by-grade structure); older rows lack them.
      level: String(e?.level ?? ""),
      term: String(e?.term ?? ""),
      result: String(e?.result ?? ""),
      credits: String(e?.credits ?? ""),
    }));
  } catch {
    return [];
  }
}

// The seven prompts live in sections.ts; a small local label lookup avoids a
// circular import weight here.
function promptLabel(id: string): string {
  const map: Record<string, string> = {
    background: "Background, identity, interest, or talent",
    challenge: "A challenge, setback, or failure",
    belief: "Questioning or challenging a belief or idea",
    gratitude: "Something someone did that made you grateful",
    growth: "An accomplishment or realization that sparked growth",
    engaging: "A topic or idea that makes you lose track of time",
    free: "Topic of your choice",
  };
  return map[id] ?? id;
}

/** Serialize the document to compact text for the AI review prompt. */
export function serializeDocument(doc: DocSection[]): string {
  const lines: string[] = [];
  for (const section of doc) {
    lines.push(`## ${section.commonAppName} [section: ${section.slug}]`);
    if (section.empty) {
      lines.push("(nothing entered yet)");
      lines.push("");
      continue;
    }
    for (const block of section.blocks) {
      if (block.rows.length) lines.push(`### ${block.title}`);
      for (const row of block.rows) {
        lines.push(`- ${row.label} [field: ${row.fieldId}]: ${row.value}`);
      }
    }
    if (section.activities) {
      for (let i = 0; i < section.activities.length; i++) {
        const a = section.activities[i];
        lines.push(
          `- Activity ${i + 1} [field: activity-${i}]: ${a.name}${a.leadershipRole ? ` (${a.leadershipRole})` : ""} — ${a.category}. ${a.description}`,
        );
      }
    }
    if (section.essay) {
      lines.push(
        `### Personal essay (${section.essay.wordCount} words, ${section.essay.finalized ? "finalized" : "draft"})`,
      );
      lines.push(`[field: essay]`);
      lines.push(section.essay.content);
    }
    if (section.additionalInfo?.trim()) {
      lines.push(`### Additional information [field: additionalInfo]`);
      lines.push(section.additionalInfo);
    }
    if (section.challenges?.trim()) {
      lines.push(`### Challenges and circumstances [field: challenges]`);
      lines.push(section.challenges);
    }
    if (section.courseEntries && section.courseEntries.length > 0) {
      for (const g of ["9", "10", "11", "12"]) {
        const inGrade = section.courseEntries.filter((e) => e.grade === g);
        if (inGrade.length === 0) continue;
        lines.push(`### Grade ${g} courses`);
        for (const e of inGrade) {
          const bits = [
            e.title || "(untitled course)",
            e.subject,
            e.level,
            e.term,
            e.result ? `grade ${e.result}` : "",
          ].filter(Boolean);
          lines.push(`- ${bits.join(" · ")}`);
        }
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}
