// "Gappy" — AppGap's customizable mascot (a friendly, childlike eagle).
//
// This file is the single source of truth for a Gappy's appearance: the config
// shape, the catalog of options shown in the customizer, a default, and a
// defensive normalizer. It is pure (no React, no browser APIs) so it can be
// imported from both server components (the navbar) and client components (the
// customizer).

// ─── Config shape ──────────────────────────────────────────────────────────────

export type GappyColorId =
  | "teal"
  | "sky"
  | "sunny"
  | "scarlet"
  | "rose"
  | "violet"
  | "forest"
  | "slate";

export type GappyHatId =
  | "none"
  | "graduation"
  | "beanie"
  | "party"
  | "crown"
  | "wizard"
  | "headphones";

export type GappyGlassesId = "none" | "round" | "square" | "sunglasses";

export type GappyShirtId = "none" | "tee" | "hoodie" | "stripe";

export interface GappyConfig {
  color: GappyColorId;
  hat: GappyHatId;
  glasses: GappyGlassesId;
  shirt: GappyShirtId;
}

// Thematic, on-brand starting look: a teal Gappy in a graduation cap.
export const DEFAULT_GAPPY: GappyConfig = {
  color: "teal",
  hat: "graduation",
  glasses: "none",
  shirt: "none",
};

// ─── Color catalog ───────────────────────────────────────────────────────────
// Each color supplies three fills: `main` (body), `dark` (wings/crest shading),
// and `light` (the pale face/belly patch). Hand-tuned hex rather than design
// tokens because this is illustration data (like AppGapLogo's fills) and must
// render identically on light and dark editor surfaces and in static contexts.
// `teal` is aligned with the brand --color-brand-teal.

export interface GappyColor {
  id: GappyColorId;
  label: string;
  main: string;
  dark: string;
  light: string;
}

export const GAPPY_COLORS: readonly GappyColor[] = [
  {
    id: "teal",
    label: "Teal",
    main: "#2BA3B8",
    dark: "#1C7E90",
    light: "#D7EEF2",
  },
  {
    id: "sky",
    label: "Sky",
    main: "#4C8DF6",
    dark: "#2F69CF",
    light: "#DCE9FC",
  },
  {
    id: "sunny",
    label: "Sunny",
    main: "#F5B700",
    dark: "#D89400",
    light: "#FBEFC2",
  },
  {
    id: "scarlet",
    label: "Scarlet",
    main: "#E8503A",
    dark: "#C13A27",
    light: "#FADAD3",
  },
  {
    id: "rose",
    label: "Rose",
    main: "#EC6A94",
    dark: "#D14C78",
    light: "#FBDDE8",
  },
  {
    id: "violet",
    label: "Violet",
    main: "#8A6BE0",
    dark: "#6D4FC4",
    light: "#E4DBF8",
  },
  {
    id: "forest",
    label: "Forest",
    main: "#3DA866",
    dark: "#2B8450",
    light: "#D4ECDD",
  },
  {
    id: "slate",
    label: "Slate",
    main: "#6B7A8F",
    dark: "#4E5A6B",
    light: "#DCE1E8",
  },
] as const;

// ─── Accessory catalogs ──────────────────────────────────────────────────────

export interface GappyOption<Id extends string> {
  id: Id;
  label: string;
}

export const GAPPY_HATS: readonly GappyOption<GappyHatId>[] = [
  { id: "none", label: "None" },
  { id: "graduation", label: "Graduation cap" },
  { id: "beanie", label: "Beanie" },
  { id: "party", label: "Party hat" },
  { id: "crown", label: "Crown" },
  { id: "wizard", label: "Wizard hat" },
  { id: "headphones", label: "Headphones" },
] as const;

export const GAPPY_GLASSES: readonly GappyOption<GappyGlassesId>[] = [
  { id: "none", label: "None" },
  { id: "round", label: "Round" },
  { id: "square", label: "Square" },
  { id: "sunglasses", label: "Sunglasses" },
] as const;

export const GAPPY_SHIRTS: readonly GappyOption<GappyShirtId>[] = [
  { id: "none", label: "None" },
  { id: "tee", label: "T-shirt" },
  { id: "hoodie", label: "Hoodie" },
  { id: "stripe", label: "Striped" },
] as const;

// ─── Lookup + normalize ──────────────────────────────────────────────────────

export function gappyColor(id: GappyColorId): GappyColor {
  return GAPPY_COLORS.find((c) => c.id === id) ?? GAPPY_COLORS[0];
}

function isOneOf<T extends string>(
  value: unknown,
  options: readonly { id: T }[],
): value is T {
  return typeof value === "string" && options.some((o) => o.id === value);
}

/**
 * Coerce any stored/untrusted value (e.g. user_metadata.gappy) into a valid
 * GappyConfig. Unknown or missing fields fall back to the default, so a corrupt
 * or partial record can never break rendering.
 */
export function normalizeGappyConfig(raw: unknown): GappyConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    color: isOneOf(r.color, GAPPY_COLORS) ? r.color : DEFAULT_GAPPY.color,
    hat: isOneOf(r.hat, GAPPY_HATS) ? r.hat : DEFAULT_GAPPY.hat,
    glasses: isOneOf(r.glasses, GAPPY_GLASSES)
      ? r.glasses
      : DEFAULT_GAPPY.glasses,
    shirt: isOneOf(r.shirt, GAPPY_SHIRTS) ? r.shirt : DEFAULT_GAPPY.shirt,
  };
}
