// Common App form model: the stored shape, defensive parsing, field visibility,
// completeness math, and the review-staleness hash. Pure (no React, no DB) so it
// is shared by server loaders, the client workspace, the preview, and the AI
// review engine — one definition of "is this field showing?" and "is this
// section complete?" everywhere.

import type { CommonAppDataKey, FieldDef, SectionDef } from "./sections";

/**
 * One section's answers. Keys are field ids; values are always stored as strings
 * (numbers/dates/radios included) so the JSONB shape is uniform and a stray type
 * from an older row can't crash loading.
 */
export type SectionValues = Record<string, string>;

export type CommonAppForm = Record<CommonAppDataKey, SectionValues>;

const DATA_KEYS: CommonAppDataKey[] = [
  "profile",
  "family",
  "education",
  "testing",
  "writing",
  "courses_grades",
];

/** An empty form (every section an empty object). */
export function emptyForm(): CommonAppForm {
  return {
    profile: {},
    family: {},
    education: {},
    testing: {},
    writing: {},
    courses_grades: {},
  };
}

/**
 * Coerce an untrusted JSONB value (one section column) into SectionValues.
 * Non-objects become {}, and each value is stringified so the form never holds a
 * non-string. This is the defensive boundary for data written by any schema.
 */
export function parseSectionValues(raw: unknown): SectionValues {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: SectionValues = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v == null) continue;
    if (typeof v === "string") out[k] = v;
    else if (typeof v === "number" || typeof v === "boolean")
      out[k] = String(v);
    // objects/arrays inside a section are ignored (never expected).
  }
  return out;
}

/** Assemble a full CommonAppForm from a common_app_forms row (or null). */
export function parseForm(row: Record<string, unknown> | null): CommonAppForm {
  const form = emptyForm();
  if (!row) return form;
  for (const key of DATA_KEYS) {
    form[key] = parseSectionValues(row[key]);
  }
  return form;
}

// ─── Field visibility ──────────────────────────────────────────────────────────

/** Is a field currently shown, given its section's values and visibleWhen rule? */
export function isFieldVisible(
  field: FieldDef,
  values: SectionValues,
): boolean {
  if (!field.visibleWhen) return true;
  const current = values[field.visibleWhen.field] ?? "";
  return field.visibleWhen.in.some((v) => String(v) === current);
}

function isFilled(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

// ─── Completeness ───────────────────────────────────────────────────────────────

export interface SectionCompletion {
  /** True when every currently-visible required field is filled. */
  complete: boolean;
  /** Count of currently-visible required fields. */
  requiredTotal: number;
  /** How many of those are filled. */
  requiredFilled: number;
  /** The visible required fields still empty (for validation UI). */
  missing: FieldDef[];
  /** Any field with text (used to tell "untouched" from "in progress"). */
  started: boolean;
}

/**
 * Completion for a schema-driven (`kind: "form"`) section. Only VISIBLE required
 * fields count — a conditional branch that doesn't apply never blocks completion.
 */
export function formSectionCompletion(
  section: SectionDef,
  values: SectionValues,
): SectionCompletion {
  const missing: FieldDef[] = [];
  let requiredTotal = 0;
  let requiredFilled = 0;
  let started = false;

  for (const group of section.groups) {
    for (const field of group.fields) {
      if (!isFieldVisible(field, values)) continue;
      const filled = isFilled(values[field.id]);
      if (filled) started = true;
      if (field.required) {
        requiredTotal += 1;
        if (filled) requiredFilled += 1;
        else missing.push(field);
      }
    }
  }

  return {
    complete: missing.length === 0,
    requiredTotal,
    requiredFilled,
    missing,
    started,
  };
}

// ─── Review staleness hash ──────────────────────────────────────────────────────

/**
 * A fast, stable, order-independent hash of arbitrary content. Used to pin a
 * Gappy review to the EXACT application content it saw: if the recomputed hash
 * differs from the stored one, the review is shown as potentially out of date.
 * Not cryptographic — collision-resistance isn't the goal; detecting any edit is.
 */
export function stableHash(value: unknown): string {
  const json = canonicalJson(value);
  // FNV-1a 32-bit over the UTF-16 code units of the canonical JSON.
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Fold to an unsigned hex string.
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Deterministic JSON with object keys sorted, so key order never affects the hash. */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(",")}}`;
}
