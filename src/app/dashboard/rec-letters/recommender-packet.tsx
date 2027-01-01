"use client";

import {
  Award,
  BookOpen,
  Check,
  Copy,
  GraduationCap,
  Lightbulb,
  Pencil,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { RecommenderPacket } from "~/lib/rec-letters/types";
import { cn } from "~/lib/utils";

// The "recommender packet" (brag sheet) — the read-only summary compiled from the
// student's existing AppGap data that they share with a teacher when they ask. It
// never lets the student edit data here (each section links back to its source);
// it only presents and copies it. This is the "already generated resume/summary"
// the student sees.

function buildPlainText(packet: RecommenderPacket): string {
  const L: string[] = [];
  L.push(`RECOMMENDER PACKET — ${packet.studentName}`);
  if (packet.gradeLevel) L.push(`Grade: ${packet.gradeLevel}`);
  if (packet.intendedMajor) L.push(`Intended major: ${packet.intendedMajor}`);
  if (packet.standoutQuality)
    L.push(`\nWhat makes me stand out: ${packet.standoutQuality}`);
  if (packet.targetColleges.length) {
    L.push(
      `\nApplying to: ${packet.targetColleges.map((c) => c.name).join(", ")}`,
    );
  }
  if (packet.activities.length) {
    L.push("\nACTIVITIES");
    for (const a of packet.activities) {
      const role = a.role ? ` (${a.role})` : "";
      const desc = a.description ? ` — ${a.description}` : "";
      L.push(`• ${a.name}${role}${desc}`);
    }
  }
  if (packet.awards.length) {
    L.push("\nAWARDS & RECOGNITION");
    for (const a of packet.awards) {
      L.push(`• ${a.name}${a.level ? ` (${a.level})` : ""}`);
    }
  }
  if (packet.coursework.length) {
    L.push("\nCOURSEWORK");
    L.push(
      packet.coursework
        .map((c) => (c.type ? `${c.name} (${c.type})` : c.name))
        .join(", "),
    );
  }
  if (packet.personalStatementTheme) {
    L.push(`\nPersonal statement: ${packet.personalStatementTheme}`);
  }
  return L.join("\n");
}

function SectionHeader({
  icon: Icon,
  label,
  editHref,
  editLabel,
}: {
  icon: typeof Award;
  label: string;
  editHref?: string;
  editLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        <Icon className="size-3.5 text-brand-teal" />
        {label}
      </p>
      {editHref ? (
        <Link
          href={editHref}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-brand-teal"
        >
          <Pencil className="size-3" />
          {editLabel ?? "Edit"}
        </Link>
      ) : null}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground/80">
      {children}
    </span>
  );
}

export function RecommenderPacketCard({
  packet,
}: {
  packet: RecommenderPacket;
}) {
  const [copied, setCopied] = useState(false);

  const isEmpty =
    packet.activities.length === 0 &&
    packet.awards.length === 0 &&
    packet.coursework.length === 0 &&
    !packet.standoutQuality;

  async function copy() {
    try {
      await navigator.clipboard.writeText(buildPlainText(packet));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked; silently no-op (the text is still on screen).
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-brand-teal/20 bg-brand-teal/[0.04] px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-teal">
            Your packet
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            A snapshot of you, built from your AppGap profile — share it when
            you ask.
          </p>
        </div>
        <button
          type="button"
          onClick={copy}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
            copied
              ? "border-brand-teal bg-brand-teal/10 text-brand-teal"
              : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {copied ? (
            <Check className="size-3.5" />
          ) : (
            <Copy className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <div className="space-y-5 p-5">
        {/* Identity */}
        <div>
          <p className="text-lg font-bold tracking-tight">
            {packet.studentName}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {packet.gradeLevel ? <Chip>{packet.gradeLevel}</Chip> : null}
            {packet.intendedMajor ? (
              <Chip>
                <GraduationCap className="mr-1 size-3 text-brand-teal" />
                {packet.intendedMajor}
              </Chip>
            ) : null}
          </div>
        </div>

        {/* Standout quality */}
        {packet.standoutQuality ? (
          <div className="rounded-xl border border-brand-teal/20 bg-brand-teal/[0.04] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-teal">
              <Sparkles className="size-3.5" />
              What makes you stand out
            </p>
            <p className="mt-1 text-sm leading-relaxed text-foreground/85">
              {packet.standoutQuality}
            </p>
          </div>
        ) : null}

        {/* Target colleges */}
        {packet.targetColleges.length > 0 ? (
          <div className="space-y-2">
            <SectionHeader
              icon={Target}
              label="Applying to"
              editHref="/dashboard/colleges"
              editLabel="My Colleges"
            />
            <div className="flex flex-wrap gap-1.5">
              {packet.targetColleges.slice(0, 10).map((c) => (
                <Chip key={c.slug ?? c.name}>{c.name}</Chip>
              ))}
              {packet.targetColleges.length > 10 ? (
                <Chip>+{packet.targetColleges.length - 10} more</Chip>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Activities */}
        {packet.activities.length > 0 ? (
          <div className="space-y-2">
            <SectionHeader
              icon={Sparkles}
              label="Activities"
              editHref="/dashboard/profile/activities"
            />
            <ul className="space-y-2">
              {packet.activities.slice(0, 6).map((a) => (
                <li key={a.name} className="text-sm leading-snug">
                  <span className="font-semibold">{a.name}</span>
                  {a.role ? (
                    <span className="text-brand-teal"> · {a.role}</span>
                  ) : null}
                  {a.description ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {a.description}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
            {packet.activities.length > 6 ? (
              <p className="text-xs text-muted-foreground">
                +{packet.activities.length - 6} more in your profile
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Awards */}
        {packet.awards.length > 0 ? (
          <div className="space-y-2">
            <SectionHeader
              icon={Award}
              label="Awards & recognition"
              editHref="/dashboard/profile/awards"
            />
            <div className="flex flex-wrap gap-1.5">
              {packet.awards.slice(0, 8).map((a) => (
                <Chip key={a.name}>{a.name}</Chip>
              ))}
            </div>
          </div>
        ) : null}

        {/* Coursework */}
        {packet.coursework.length > 0 ? (
          <div className="space-y-2">
            <SectionHeader
              icon={BookOpen}
              label="Coursework"
              editHref="/dashboard/profile/coursework"
            />
            <p className="text-sm leading-relaxed text-foreground/80">
              {packet.coursework
                .slice(0, 16)
                .map((c) => c.name)
                .join(" · ")}
            </p>
          </div>
        ) : null}

        {isEmpty ? (
          <div className="flex items-start gap-2 rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-teal" />
            <span>
              Your packet fills in as you complete your AppGap profile — add{" "}
              <Link
                href="/dashboard/profile/activities"
                className="font-medium text-brand-teal hover:underline"
              >
                activities
              </Link>
              ,{" "}
              <Link
                href="/dashboard/profile/awards"
                className="font-medium text-brand-teal hover:underline"
              >
                awards
              </Link>
              , and run your gap analysis to give recommenders more to work
              with.
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
