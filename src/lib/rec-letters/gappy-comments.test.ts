import { describe, expect, it } from "vitest";
import { buildGappyComments, gappyHeadline } from "./gappy-comments";
import type {
  GradeLevel,
  Recommender,
  RecommenderPacket,
  RelationshipKind,
  SubjectCategory,
} from "./types";

// ── Fixtures ──────────────────────────────────────────────────────────────────

function rec(overrides: Partial<Recommender> = {}): Recommender {
  return {
    id: Math.random().toString(36).slice(2),
    name: "Ms. Teacher",
    subject: "Class",
    subjectCategory: "english",
    relationship: "teacher",
    grades: ["11"],
    knownContext: "",
    email: "",
    status: "considering",
    email_draft: null,
    reflections: {},
    resume: null,
    resumeDoc: null,
    sortOrder: 0,
    ...overrides,
  };
}

function teacher(
  name: string,
  cat: SubjectCategory,
  grades: GradeLevel[],
): Recommender {
  return rec({ name, subjectCategory: cat, subject: name, grades });
}

function nonTeacher(kind: RelationshipKind): Recommender {
  return rec({ relationship: kind, subjectCategory: "", grades: [] });
}

function packet(overrides: Partial<RecommenderPacket> = {}): RecommenderPacket {
  return {
    studentName: "Alex",
    gradeLevel: "12th",
    highSchool: null,
    satScore: null,
    actScore: null,
    gpa: null,
    intendedMajor: "Biology",
    engineeringLeaning: false,
    targetColleges: [],
    activities: [],
    awards: [],
    coursework: [],
    standoutQuality: null,
    personalStatementTheme: null,
    ...overrides,
  };
}

const ids = (cs: ReturnType<typeof buildGappyComments>) => cs.map((c) => c.id);

// ── Empty state ─────────────────────────────────────────────────────────────

describe("empty state", () => {
  it("welcomes and coaches when there are no recommenders", () => {
    const cs = buildGappyComments([], packet());
    expect(ids(cs)).toContain("empty-welcome");
    expect(ids(cs)).toContain("empty-who");
    // No count/recency rules should fire with nobody added.
    expect(ids(cs)).not.toContain("one-teacher");
  });
});

// ── Count of teacher letters ────────────────────────────────────────────────

describe("teacher count", () => {
  it("warns when there is no teacher at all", () => {
    const cs = buildGappyComments([nonTeacher("coach")], packet());
    expect(ids(cs)).toContain("no-teacher");
    expect(cs.find((c) => c.id === "no-teacher")?.tone).toBe("warning");
  });

  it("nudges to add a second teacher when there is one", () => {
    const cs = buildGappyComments([teacher("A", "english", ["11"])], packet());
    expect(ids(cs)).toContain("one-teacher");
  });

  it("does not nudge for a second teacher when two are present", () => {
    const cs = buildGappyComments(
      [teacher("A", "english", ["11"]), teacher("B", "math", ["12"])],
      packet(),
    );
    expect(ids(cs)).not.toContain("one-teacher");
  });

  it("warns about over-asking with four or more teachers", () => {
    const cs = buildGappyComments(
      [
        teacher("A", "english", ["11"]),
        teacher("B", "math", ["12"]),
        teacher("C", "science", ["11"]),
        teacher("D", "social_studies", ["12"]),
      ],
      packet(),
    );
    expect(ids(cs)).toContain("over-ask");
  });
});

// ── Recency ─────────────────────────────────────────────────────────────────

describe("grade recency", () => {
  it("tips toward recent teachers when all are 9th/10th", () => {
    const cs = buildGappyComments(
      [teacher("A", "english", ["9"]), teacher("B", "math", ["10"])],
      packet(),
    );
    expect(ids(cs)).toContain("need-recent");
    expect(ids(cs)).not.toContain("recent-good");
  });

  it("praises when a recent (11th/12th) teacher is present", () => {
    const cs = buildGappyComments([teacher("A", "english", ["12"])], packet());
    expect(ids(cs)).toContain("recent-good");
    expect(ids(cs)).not.toContain("need-recent");
  });

  it("does not demand recency when no grades are recorded yet", () => {
    const cs = buildGappyComments([teacher("A", "english", [])], packet());
    expect(ids(cs)).not.toContain("need-recent");
  });
});

// ── Core subjects ───────────────────────────────────────────────────────────

describe("core subjects", () => {
  it("tips to add a core-subject teacher when only electives chosen", () => {
    const cs = buildGappyComments(
      [teacher("Art", "arts", ["11"]), teacher("CTE", "cte", ["12"])],
      packet(),
    );
    expect(ids(cs)).toContain("need-core");
  });

  it("does not ask for a core teacher when one is core", () => {
    const cs = buildGappyComments(
      [teacher("Eng", "english", ["11"]), teacher("Art", "arts", ["12"])],
      packet(),
    );
    expect(ids(cs)).not.toContain("need-core");
  });
});

// ── Subject diversity ───────────────────────────────────────────────────────

describe("subject diversity", () => {
  it("suggests mixing subjects when both teachers share a category", () => {
    const cs = buildGappyComments(
      [teacher("A", "science", ["11"]), teacher("B", "science", ["12"])],
      packet(),
    );
    expect(ids(cs)).toContain("diversify-subjects");
    expect(ids(cs)).not.toContain("diverse-good");
  });

  it("praises a spread across two departments", () => {
    const cs = buildGappyComments(
      [teacher("A", "science", ["11"]), teacher("B", "english", ["12"])],
      packet(),
    );
    expect(ids(cs)).toContain("diverse-good");
    expect(ids(cs)).not.toContain("diversify-subjects");
  });
});

// ── Engineering / STEM ──────────────────────────────────────────────────────

describe("engineering applicants", () => {
  const eng = packet({
    intendedMajor: "Mechanical Engineering",
    engineeringLeaning: true,
  });

  it("warns engineering applicants with no STEM letter", () => {
    const cs = buildGappyComments([teacher("A", "english", ["11"])], eng);
    const stem = cs.find((c) => c.id === "need-stem");
    expect(stem).toBeDefined();
    expect(stem?.tone).toBe("warning");
    expect(ids(cs)).not.toContain("stem-good");
  });

  it("praises engineering applicants who have a STEM letter", () => {
    const cs = buildGappyComments([teacher("A", "math", ["12"])], eng);
    expect(ids(cs)).toContain("stem-good");
    expect(ids(cs)).not.toContain("need-stem");
  });

  it("does not raise STEM guidance for non-engineering applicants", () => {
    const cs = buildGappyComments([teacher("A", "english", ["11"])], packet());
    expect(ids(cs)).not.toContain("need-stem");
    expect(ids(cs)).not.toContain("stem-good");
  });
});

// ── Non-teacher letters ─────────────────────────────────────────────────────

describe("supplemental recommenders", () => {
  it("frames non-teacher letters as supplemental", () => {
    const cs = buildGappyComments(
      [teacher("A", "english", ["11"]), nonTeacher("employer")],
      packet(),
    );
    expect(ids(cs)).toContain("supplemental-context");
  });
});

// ── Standing tips + ordering ──────────────────────────────────────────────────

describe("standing tips and ordering", () => {
  it("always includes timing and brag-sheet tips once someone is added", () => {
    const cs = buildGappyComments([teacher("A", "english", ["11"])], packet());
    expect(ids(cs)).toContain("timing");
    expect(ids(cs)).toContain("brag-sheet");
  });

  it("surfaces warnings before praise", () => {
    const cs = buildGappyComments(
      [teacher("A", "english", ["9"]), nonTeacher("coach")],
      packet({ engineeringLeaning: true, intendedMajor: "Engineering" }),
    );
    const firstWarning = cs.findIndex((c) => c.tone === "warning");
    const firstPraise = cs.findIndex((c) => c.tone === "praise");
    expect(firstWarning).toBeGreaterThanOrEqual(0);
    if (firstPraise >= 0) expect(firstWarning).toBeLessThan(firstPraise);
  });

  it("headline reflects the most urgent tone", () => {
    const warn = buildGappyComments([nonTeacher("coach")], packet());
    expect(gappyHeadline(warn)).toBe("You'll need at least one teacher");
  });
});
