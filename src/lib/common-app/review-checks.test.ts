import { describe, expect, it } from "vitest";
import { CURRENT_CYCLE, cycleConfig } from "./cycle";
import {
  emptyForm,
  formSectionCompletion,
  isFieldVisible,
  parseSectionValues,
  stableHash,
} from "./form";
import {
  coursesGradesRollup,
  deterministicComments,
  reviewHash,
  sectionStatuses,
} from "./review-checks";
import { findSection, getSections } from "./sections";
import type { CollegeRequirementDTO, ReviewContext } from "./types";

const cycle = cycleConfig(CURRENT_CYCLE);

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

function college(
  status: CollegeRequirementDTO["status"],
  id = status,
): CollegeRequirementDTO {
  return {
    collegeId: id,
    name: `College ${id}`,
    slug: id,
    status,
    conditions: null,
    sourceUrl: null,
    verifiedAt: status === "unknown" ? null : "2026-01-01",
  };
}

describe("parseSectionValues", () => {
  it("coerces scalars to strings and drops nested objects/nulls", () => {
    const v = parseSectionValues({
      a: "x",
      n: 12,
      b: true,
      nil: null,
      obj: { nested: 1 },
      arr: [1, 2],
    });
    expect(v).toEqual({ a: "x", n: "12", b: "true" });
  });

  it("returns {} for non-objects", () => {
    expect(parseSectionValues(null)).toEqual({});
    expect(parseSectionValues("nope")).toEqual({});
    expect(parseSectionValues([1, 2])).toEqual({});
  });
});

describe("isFieldVisible", () => {
  const profile = findSection("profile", cycle);
  const mailing = profile?.groups
    .flatMap((g) => g.fields)
    .find((f) => f.id === "mailingAddress");

  it("hides a conditional field until its controller matches", () => {
    expect(mailing).toBeTruthy();
    if (!mailing) return;
    expect(isFieldVisible(mailing, {})).toBe(false);
    expect(isFieldVisible(mailing, { mailingDifferent: "no" })).toBe(false);
    expect(isFieldVisible(mailing, { mailingDifferent: "yes" })).toBe(true);
  });
});

describe("formSectionCompletion", () => {
  it("reports an empty required section as incomplete", () => {
    const profile = findSection("profile", cycle);
    expect(profile).toBeTruthy();
    if (!profile) return;
    const c = formSectionCompletion(profile, {});
    expect(c.complete).toBe(false);
    expect(c.started).toBe(false);
    expect(c.missing.some((f) => f.id === "legalFirstName")).toBe(true);
  });

  it("ignores hidden conditional required fields", () => {
    // Education 'curriculumExplanation' is only required-visible when
    // standardCurriculum === 'no'; it is not required anyway, so completion must
    // depend only on the visible required fields.
    const education = findSection("education", cycle);
    if (!education) return;
    const filled: Record<string, string> = {
      schoolName: "Central High",
      graduationDate: "2027-06-01",
    };
    const c = formSectionCompletion(education, filled);
    expect(c.complete).toBe(true);
  });
});

describe("stableHash", () => {
  it("is order-independent over object keys", () => {
    expect(stableHash({ a: 1, b: 2 })).toBe(stableHash({ b: 2, a: 1 }));
  });
  it("changes when a value changes", () => {
    expect(stableHash({ a: 1 })).not.toBe(stableHash({ a: 2 }));
  });
});

describe("deterministicComments", () => {
  it("flags empty required sections and no activities on an empty app", () => {
    const comments = deterministicComments(ctx());
    expect(
      comments.some(
        (c) => c.anchor.sectionSlug === "profile" && c.severity === "error",
      ),
    ).toBe(true);
    expect(comments.some((c) => c.anchor.sectionSlug === "activities")).toBe(
      true,
    );
  });

  it("detects a malformed email as an error", () => {
    const form = emptyForm();
    form.profile.email = "not-an-email";
    const comments = deterministicComments(ctx({ form }));
    expect(
      comments.some(
        (c) => c.anchor.fieldId === "email" && c.severity === "error",
      ),
    ).toBe(true);
  });

  it("flags Courses & Grades required-but-empty when a college requires it", () => {
    const comments = deterministicComments(
      ctx({ colleges: [college("required")] }),
    );
    expect(
      comments.some(
        (c) =>
          c.anchor.sectionSlug === "courses-grades" && c.severity === "error",
      ),
    ).toBe(true);
  });

  it("does not flag Courses & Grades when none require it", () => {
    const comments = deterministicComments(
      ctx({ colleges: [college("not_required")] }),
    );
    expect(
      comments.some((c) => c.anchor.sectionSlug === "courses-grades"),
    ).toBe(false);
  });
});

describe("coursesGradesRollup", () => {
  it("counts statuses and never folds unknown into not-required", () => {
    const roll = coursesGradesRollup(
      ctx({
        colleges: [
          college("required"),
          college("unknown"),
          college("not_required"),
        ],
      }),
    );
    expect(roll.requiredCount).toBe(1);
    expect(roll.unknownCount).toBe(1);
    expect(roll.anyRequired).toBe(true);
  });
});

describe("sectionStatuses", () => {
  it("returns one status per section, activities complete once present", () => {
    const statuses = sectionStatuses(
      ctx({
        activities: [
          {
            id: "a1",
            name: "Robotics",
            category: "STEM",
            grades: ["11"],
            leadershipRole: "Captain",
            description: "Led the team.",
            hoursPerWeek: 5,
            weeksPerYear: 30,
          },
        ],
      }),
    );
    expect(statuses).toHaveLength(getSections(cycle).length);
    const activities = statuses.find((s) => s.slug === "activities");
    expect(activities?.complete).toBe(true);
  });
});

describe("reviewHash", () => {
  it("changes when the form changes but is stable otherwise", () => {
    const base = ctx();
    const h1 = reviewHash(base);
    expect(reviewHash(ctx())).toBe(h1);
    const edited = emptyForm();
    edited.profile.legalFirstName = "Sam";
    expect(reviewHash(ctx({ form: edited }))).not.toBe(h1);
  });
});
