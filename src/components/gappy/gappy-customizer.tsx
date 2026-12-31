"use client";

import { useState } from "react";
import { Gappy } from "~/components/gappy/gappy";
import { GappyReactive } from "~/components/gappy/gappy-reactive";
import {
  GAPPY_COLORS,
  GAPPY_GLASSES,
  GAPPY_HATS,
  GAPPY_SHIRTS,
  type GappyColorId,
  type GappyConfig,
  gappyColor,
} from "~/lib/gappy";
import { cn } from "~/lib/utils";

type Tab = "color" | "hat" | "glasses" | "shirt";

const TABS: { id: Tab; label: string }[] = [
  { id: "color", label: "Bird" },
  { id: "hat", label: "Hat" },
  { id: "glasses", label: "Glasses" },
  { id: "shirt", label: "Shirt" },
];

// A reusable editor for a Gappy. Fully controlled: it never stores the config,
// it just renders `value` and reports every change through `onChange`, so the
// parent owns persistence (onboarding or the account page).
export function GappyCustomizer({
  value,
  onChange,
  className,
}: {
  value: GappyConfig;
  onChange: (next: GappyConfig) => void;
  className?: string;
}) {
  const [tab, setTab] = useState<Tab>("color");
  const color = gappyColor(value.color);

  return (
    <div className={cn("space-y-6", className)}>
      {/* Preview */}
      <div className="flex justify-center">
        <div
          className="flex size-40 items-center justify-center rounded-3xl ring-1 ring-border"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${color.light}, ${color.light}88 60%, transparent 100%)`,
          }}
        >
          <GappyReactive config={value} className="size-32" />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl bg-muted p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              tab === t.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Options */}
      {tab === "color" ? (
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
          {GAPPY_COLORS.map((c) => (
            <ColorSwatch
              key={c.id}
              id={c.id}
              label={c.label}
              fill={c.main}
              selected={value.color === c.id}
              onSelect={() => onChange({ ...value, color: c.id })}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {tab === "hat" &&
            GAPPY_HATS.map((o) => (
              <OptionCard
                key={o.id}
                label={o.label}
                preview={{ ...value, hat: o.id }}
                selected={value.hat === o.id}
                onSelect={() => onChange({ ...value, hat: o.id })}
              />
            ))}
          {tab === "glasses" &&
            GAPPY_GLASSES.map((o) => (
              <OptionCard
                key={o.id}
                label={o.label}
                preview={{ ...value, glasses: o.id }}
                selected={value.glasses === o.id}
                onSelect={() => onChange({ ...value, glasses: o.id })}
              />
            ))}
          {tab === "shirt" &&
            GAPPY_SHIRTS.map((o) => (
              <OptionCard
                key={o.id}
                label={o.label}
                preview={{ ...value, shirt: o.id }}
                selected={value.shirt === o.id}
                onSelect={() => onChange({ ...value, shirt: o.id })}
              />
            ))}
        </div>
      )}
    </div>
  );
}

function ColorSwatch({
  id,
  label,
  fill,
  selected,
  onSelect,
}: {
  id: GappyColorId;
  label: string;
  fill: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      className={cn(
        "flex aspect-square items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-background transition-all",
        selected ? "ring-brand-teal" : "ring-transparent hover:ring-border",
      )}
      data-color={id}
    >
      <span
        className="size-full rounded-full border border-black/10"
        style={{ backgroundColor: fill }}
      />
    </button>
  );
}

function OptionCard({
  label,
  preview,
  selected,
  onSelect,
}: {
  label: string;
  preview: GappyConfig;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl border bg-card p-2 transition-colors",
        selected
          ? "border-brand-teal ring-1 ring-brand-teal"
          : "border-border hover:bg-muted",
      )}
    >
      <Gappy config={preview} className="size-14" title={label} blink={false} />
      <span className="text-center text-xs font-medium leading-tight">
        {label}
      </span>
    </button>
  );
}
