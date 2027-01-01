"use client";

import { useEffect, useState } from "react";
import { Gappy } from "~/components/gappy/gappy";
import { DEFAULT_GAPPY } from "~/lib/gappy";
import type {
  Recommender,
  RecommenderEmailDraft,
  RecommenderPacket,
} from "~/lib/rec-letters/types";
import { GappySideComments } from "./gappy-side-comments";
import { RecommenderPacketCard } from "./recommender-packet";
import { RecommendersPanel } from "./recommenders-panel";

export type RecLettersData = {
  packet: RecommenderPacket;
  recommenders: Recommender[];
  isPro: boolean;
};

// The Rec Letters workspace. Owns the live recommender list so Gappy's coaching
// and the recommenders panel share one source of truth: mutations persist via
// server actions + router.refresh(), and this component re-syncs from the fresh
// server props (the useEffect) so Gappy updates as the list changes. A soft,
// transparent Gappy-and-letters motif sits behind everything.
export function RecLettersWorkspace({ data }: { data: RecLettersData }) {
  const [recommenders, setRecommenders] = useState<Recommender[]>(
    data.recommenders,
  );

  // Re-sync whenever the server sends a new list (after a router.refresh()).
  useEffect(() => {
    setRecommenders(data.recommenders);
  }, [data.recommenders]);

  // Optimistically reflect a freshly generated/saved draft so Gappy and the card
  // update instantly, before the refresh round-trips.
  function onLocalDraft(id: string, draft: RecommenderEmailDraft) {
    setRecommenders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, email_draft: draft } : r)),
    );
  }

  return (
    <div className="relative">
      <BackgroundMotif />

      {/* Two equal halves: the packet on the left, recommenders on the right. */}
      <div className="relative z-10 grid gap-6 md:grid-cols-2">
        <RecommenderPacketCard packet={data.packet} />
        <RecommendersPanel
          recommenders={recommenders}
          packet={data.packet}
          isPro={data.isPro}
          onLocalDraft={onLocalDraft}
        />
      </div>

      {/* Gappy's pointers as dismissible floating side comments. */}
      <GappySideComments recommenders={recommenders} packet={data.packet} />
    </div>
  );
}

// A soft, transparent background: an oversized Gappy peeking from the corner plus
// a few faint envelopes/letters — the "mascot + rec letter" motif. Purely
// decorative, so it's aria-hidden and never intercepts clicks.
function BackgroundMotif() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-0 overflow-hidden"
    >
      {/* Soft teal glow */}
      <div className="absolute -left-24 -top-24 size-72 rounded-full bg-brand-teal/5 blur-3xl" />

      {/* Oversized faded Gappy, bottom-left (the live assistant lives bottom-right),
          gently swaying. */}
      <div className="animate-mascot-sway absolute -bottom-10 -left-6 opacity-[0.06] dark:opacity-[0.08]">
        <Gappy config={DEFAULT_GAPPY} blink={false} className="size-64" />
      </div>

      {/* Faint envelope glyphs */}
      <Envelope className="absolute right-[8%] top-6 size-16 rotate-[12deg] text-brand-teal/10" />
      <Envelope className="absolute left-[18%] top-24 size-10 rotate-[-8deg] text-brand-teal/[0.08]" />
      <Envelope className="absolute bottom-24 right-[22%] size-12 rotate-[6deg] text-brand-teal/[0.07]" />
    </div>
  );
}

function Envelope({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m2 7 10 6 10-6" />
    </svg>
  );
}
