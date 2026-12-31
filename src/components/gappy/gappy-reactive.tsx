"use client";

import { useEffect, useRef, useState } from "react";
import { Gappy } from "~/components/gappy/gappy";
import type { GappyConfig } from "~/lib/gappy";
import { cn } from "~/lib/utils";

// Client wrapper that makes a Gappy react: it waves (a one-shot wing animation)
// when clicked, and whenever its config actually changes (i.e. the user edits
// it). The underlying <Gappy> stays pure/server-safe and keeps auto-blinking;
// this only layers interaction on top, so it's used for the prominent instances
// (nav badge, editor preview) — not the static option thumbnails.
export function GappyReactive({
  config,
  className,
  title,
}: {
  config: GappyConfig;
  className?: string;
  title?: string;
}) {
  // Each bump remounts <Gappy> via `key`, restarting the one-shot wave cleanly
  // even if it's triggered again mid-wave.
  const [waves, setWaves] = useState(0);

  // Wave on click. Attached as a native listener (rather than an onClick prop)
  // so this decorative flourish needs no interactive role/keyboard handler — the
  // click still bubbles to any real control wrapping it, e.g. the nav button.
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onClick = () => setWaves((n) => n + 1);
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, []);

  // Wave on a real value change (not on mount, and not on re-renders that keep
  // the same config), so editing an option plays the wave.
  const signature = JSON.stringify(config);
  const prevSignature = useRef(signature);
  useEffect(() => {
    if (prevSignature.current !== signature) {
      prevSignature.current = signature;
      setWaves((n) => n + 1);
    }
  }, [signature]);

  return (
    <span ref={ref} className="inline-flex cursor-pointer">
      <Gappy
        key={waves}
        config={config}
        title={title}
        className={cn(className, waves > 0 && "gappy--wave")}
      />
    </span>
  );
}
