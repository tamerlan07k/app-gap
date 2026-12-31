import { describe, expect, it } from "vitest";
import { CURRENT_CYCLE, cycleConfig } from "./cycle";
import {
  buildDocument,
  type DocSection,
  parseCourseEntries,
  serializeDocument,
} from "./document";
import { emptyForm } from "./form";
import type { ReviewContext } from "./types";

function ctx(overrides: Partial<ReviewContext> = {}): ReviewContext {
  return {
    cycleId: CURRENT_CYCLE,
    form: emptyForm(),
    activities: [],
    essay: null,
    additionalInfo: "",
    colleges: [],
    ...overrides,
  };
}

const find = (doc: DocSection[], slug: string) =>
  doc.find((s) => s.slug === slug);

describe("cycle config", () => {
  it("carries the 250-word Challenges & Circumstances limit", () => {
    expect(cycleConfig(CURRENT_CYCLE).challengesWordLimit).toBe(250);
    expect(cycleConfig(CURRENT_CYCLE).additionalInfoWordLimit).toBe(300);
  });
});

describe("parseCourseEntries", () => {
  it("carries id, level and term, and defaults them for legacy rows", () => {
    const parsed = parseCourseEntries(
      JSON.stringify([
        {
          id: "x",
          grade: "11",
          title: "AP Calc",
          level: "AP",
          term: "Full year",
          result: "A",
        },
        { grade: "9", title: "Biology" }, // legacy: no id/level/term
      ]),
    );
    expect(parsed[0]).toMatchObject({
      id: "x",
      grade: "11",
      level: "AP",
      term: "Full year",
    });
    expect(parsed[1]).toMatchObject({ id: "", level: "", term: "" });
  });

  it("is tolerant of malformed input", () => {
    expect(parseCourseEntries(undefined)).toEqual([]);
    expect(parseCourseEntries("not json")).toEqual([]);
    expect(parseCourseEntries("{}")).toEqual([]);
  });
});

describe("buildDocument — Writing", () => {
  it("surfaces Challenges & Circumstances and marks the section non-empty", () => {
    const form = emptyForm();
    form.writing.challenges = "A flood closed my school for a month.";
    const writing = find(buildDocument(ctx({ form })), "writing");
    expect(writing?.challenges).toContain("flood");
    expect(writing?.empty).toBe(false);
  });

  it("stays empty when no essay, additional info, or challenges exist", () => {
    const writing = find(buildDocument(ctx()), "writing");
    expect(writing?.empty).toBe(true);
  });
});

describe("buildDocument — Courses & Grades", () => {
  it("exposes structured course entries (for the by-grade table)", () => {
    const form = emptyForm();
    form.courses_grades.entries = JSON.stringify([
      {
        id: "a",
        grade: "11",
        title: "AP Calculus",
        subject: "Math",
        level: "AP",
        term: "Full year",
        result: "A",
      },
    ]);
    const cg = find(buildDocument(ctx({ form })), "courses-grades");
    expect(cg?.courseEntries).toHaveLength(1);
    expect(cg?.courseEntries?.[0]).toMatchObject({
      grade: "11",
      level: "AP",
      term: "Full year",
    });
    expect(cg?.empty).toBe(false);
  });
});

describe("serializeDocument (AI prompt text)", () => {
  it("includes challenges and the by-grade courses", () => {
    const form = emptyForm();
    form.writing.challenges = "Caring for a sick parent.";
    form.courses_grades.entries = JSON.stringify([
      {
        id: "a",
        grade: "11",
        title: "AP Calculus",
        subject: "Math",
        level: "AP",
        term: "Full year",
        result: "A",
      },
    ]);
    const text = serializeDocument(buildDocument(ctx({ form })));
    expect(text).toContain("Challenges and circumstances");
    expect(text).toContain("Caring for a sick parent");
    expect(text).toContain("Grade 11 courses");
    expect(text).toContain("AP Calculus");
  });
});
