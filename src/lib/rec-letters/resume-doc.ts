import {
  RESUME_SECTION_KEYS,
  type RecommenderPacket,
  type ResumeDoc,
  type ResumeDocActivity,
  type ResumeDocAward,
  type ResumeSectionKey,
} from "./types";

// Helpers for the editable résumé document: build one from the live packet + AI
// prose, and validate an untrusted JSONB blob back into a ResumeDoc. Kept free of
// React/Supabase so both the server (db mapper) and the client editor can use it.

let idSeq = 0;
function genId(prefix: string): string {
  idSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSeq}`;
}

/** The GPA / SAT / ACT line, each part shown only when present. */
function statsLine(packet: RecommenderPacket): string {
  return [
    packet.gpa ? `GPA ${packet.gpa}` : null,
    packet.satScore ? `SAT ${packet.satScore}` : null,
    packet.actScore ? `ACT ${packet.actScore}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Build a fresh editable document from the packet and the generated prose. */
export function buildResumeDoc(
  packet: RecommenderPacket,
  summary: string,
  note: string,
): ResumeDoc {
  return {
    name: packet.studentName || "",
    headline: packet.intendedMajor
      ? `Intended major: ${packet.intendedMajor}`
      : "",
    school: packet.highSchool || "",
    grade: packet.gradeLevel || "",
    stats: statsLine(packet),
    coursework: packet.coursework
      .slice(0, 18)
      .map((c) => c.name)
      .join(", "),
    summary: summary || "",
    activities: packet.activities.map<ResumeDocActivity>((a) => ({
      id: genId("act"),
      title: a.name,
      role: a.role,
      description: a.description,
    })),
    awards: packet.awards.map<ResumeDocAward>((a) => ({
      id: genId("awd"),
      name: a.name,
      detail: [a.level, a.grade ? `Grade ${a.grade}` : ""]
        .filter(Boolean)
        .join(" · "),
    })),
    note: note || "",
    sectionOrder: [...RESUME_SECTION_KEYS],
  };
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/** Validate an untrusted JSONB value into a ResumeDoc, or null if unusable. */
export function parseResumeDoc(value: unknown): ResumeDoc | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;

  const activities = Array.isArray(v.activities)
    ? v.activities.map((a): ResumeDocActivity => {
        const o = (a ?? {}) as Record<string, unknown>;
        return {
          id: str(o.id) || genId("act"),
          title: str(o.title),
          role: str(o.role),
          description: str(o.description),
        };
      })
    : [];

  const awards = Array.isArray(v.awards)
    ? v.awards.map((a): ResumeDocAward => {
        const o = (a ?? {}) as Record<string, unknown>;
        return {
          id: str(o.id) || genId("awd"),
          name: str(o.name),
          detail: str(o.detail),
        };
      })
    : [];

  const order = Array.isArray(v.sectionOrder)
    ? (v.sectionOrder.filter((k): k is ResumeSectionKey =>
        (RESUME_SECTION_KEYS as string[]).includes(k as string),
      ) as ResumeSectionKey[])
    : [];
  // Ensure every section appears exactly once, preserving the stored order.
  const sectionOrder: ResumeSectionKey[] = [
    ...order,
    ...RESUME_SECTION_KEYS.filter((k) => !order.includes(k)),
  ];

  return {
    name: str(v.name),
    headline: str(v.headline),
    school: str(v.school),
    grade: str(v.grade),
    stats: str(v.stats),
    coursework: str(v.coursework),
    summary: str(v.summary),
    activities,
    awards,
    note: str(v.note),
    sectionOrder,
  };
}

/** A stable id for a new list item, used by the editor when adding rows. */
export function newItemId(prefix: "act" | "awd"): string {
  return genId(prefix);
}
