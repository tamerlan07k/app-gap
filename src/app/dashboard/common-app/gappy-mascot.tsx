"use client";

import { Gappy } from "~/components/gappy/gappy";
import { DEFAULT_GAPPY, type GappyConfig } from "~/lib/gappy";
import { cn } from "~/lib/utils";

// A Gappy with a "mood" that maps to one of the CSS reviewer animations
// (talking / pointing / celebrate / idle-blink). Uses the existing <Gappy> SVG
// and the existing mascot assets — no redesign, no new character.

export type GappyMood = "idle" | "talking" | "pointing" | "celebrate";

const MOOD_CLASS: Record<GappyMood, string> = {
  idle: "",
  talking: "gappy--talk",
  pointing: "gappy--point",
  celebrate: "gappy--celebrate",
};

export function GappyMascot({
  mood = "idle",
  config = DEFAULT_GAPPY,
  className,
  title = "Gappy",
}: {
  mood?: GappyMood;
  config?: GappyConfig;
  className?: string;
  title?: string;
}) {
  return (
    <Gappy
      config={config}
      blink={mood === "idle"}
      title={title}
      className={cn(className, MOOD_CLASS[mood])}
    />
  );
}
