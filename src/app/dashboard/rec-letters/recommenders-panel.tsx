"use client";

import {
  Check,
  Copy,
  FileText,
  Loader2,
  Lock,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import {
  type GradeLevel,
  RECOMMENDER_STATUSES,
  RELATIONSHIP_LABELS,
  type Recommender,
  type RecommenderEmailDraft,
  type RecommenderPacket,
  STATUS_LABELS,
  SUBJECT_CATEGORY_LABELS,
  type SubjectCategory,
} from "~/lib/rec-letters/types";
import { cn } from "~/lib/utils";
import {
  deleteRecommender,
  saveEmailDraft,
  setRecommenderStatus,
} from "./actions";
import { RecommenderForm } from "./recommender-form";
import { ResumeSection } from "./resume-section";

const STATUS_PILL: Record<string, string> = {
  considering: "bg-muted text-muted-foreground",
  asked: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  confirmed: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  submitted: "bg-brand-teal/10 text-brand-teal",
};

export function RecommendersPanel({
  recommenders,
  packet,
  isPro,
  onLocalDraft,
}: {
  recommenders: Recommender[];
  packet: RecommenderPacket;
  isPro: boolean;
  onLocalDraft: (id: string, draft: RecommenderEmailDraft) => void;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-teal">
            Your recommenders
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Add the teachers and mentors you're considering, then draft your
            ask.
          </p>
        </div>
        {!adding ? (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus />
            Add
          </Button>
        ) : null}
      </div>

      <div className="space-y-3 p-5">
        {adding ? (
          <RecommenderForm
            onSaved={() => setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        ) : null}

        {recommenders.length === 0 && !adding ? (
          <EmptyState onAdd={() => setAdding(true)} />
        ) : null}

        {recommenders.map((r) => (
          <RecommenderCard
            key={r.id}
            recommender={r}
            packet={packet}
            isPro={isPro}
            onLocalDraft={onLocalDraft}
          />
        ))}
      </div>
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-12 text-center">
      <div className="flex size-11 items-center justify-center rounded-2xl bg-brand-teal/10">
        <UserPlus className="size-5 text-brand-teal" />
      </div>
      <div className="max-w-xs space-y-1">
        <p className="text-sm font-semibold">No recommenders yet</p>
        <p className="text-xs text-muted-foreground">
          Add the first teacher you have in mind. Gappy will sanity-check your
          mix as you go.
        </p>
      </div>
      <Button size="sm" onClick={onAdd}>
        <Plus />
        Add your first recommender
      </Button>
    </div>
  );
}

function GradeChips({ grades }: { grades: GradeLevel[] }) {
  if (grades.length === 0) return null;
  return (
    <span className="text-xs text-muted-foreground">
      Grade{grades.length > 1 ? "s" : ""} {grades.join(", ")}
    </span>
  );
}

function RecommenderCard({
  recommender,
  packet,
  isPro,
  onLocalDraft,
}: {
  recommender: Recommender;
  packet: RecommenderPacket;
  isPro: boolean;
  onLocalDraft: (id: string, draft: RecommenderEmailDraft) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [openSection, setOpenSection] = useState<"none" | "email" | "resume">(
    "none",
  );
  const [busy, startTransition] = useTransition();

  function toggleSection(section: "email" | "resume") {
    setOpenSection((cur) => (cur === section ? "none" : section));
  }

  const cat =
    recommender.subjectCategory !== ""
      ? SUBJECT_CATEGORY_LABELS[recommender.subjectCategory as SubjectCategory]
      : null;

  function cycleStatus() {
    const i = RECOMMENDER_STATUSES.indexOf(recommender.status);
    const next = RECOMMENDER_STATUSES[(i + 1) % RECOMMENDER_STATUSES.length];
    startTransition(async () => {
      await setRecommenderStatus(recommender.id, next);
      router.refresh();
    });
  }

  function remove() {
    if (
      !window.confirm(
        `Remove ${recommender.name || "this recommender"}? This also deletes their drafted email.`,
      )
    )
      return;
    startTransition(async () => {
      await deleteRecommender(recommender.id);
      router.refresh();
    });
  }

  if (editing) {
    return (
      <RecommenderForm
        recommender={recommender}
        onSaved={() => setEditing(false)}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-semibold">
              {recommender.name || "Unnamed recommender"}
            </p>
            <span className="text-xs text-muted-foreground">
              {RELATIONSHIP_LABELS[recommender.relationship]}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {recommender.subject ? (
              <span className="text-sm text-foreground/80">
                {recommender.subject}
              </span>
            ) : null}
            {cat ? (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                {cat}
              </span>
            ) : null}
            <GradeChips grades={recommender.grades} />
          </div>
          {recommender.knownContext ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              {recommender.knownContext}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={cycleStatus}
          disabled={busy}
          title="Click to update status"
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-80 disabled:opacity-50",
            STATUS_PILL[recommender.status],
          )}
        >
          {STATUS_LABELS[recommender.status]}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          onClick={() => toggleSection("email")}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-teal hover:underline"
        >
          <Mail className="size-3.5" />
          {recommender.email_draft
            ? "View request email"
            : "Draft request email"}
        </button>
        <button
          type="button"
          onClick={() => toggleSection("resume")}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-teal hover:underline"
        >
          <FileText className="size-3.5" />
          {recommender.resume ? "View résumé & PDF" : "Build résumé & PDF"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <Pencil className="size-3" />
          Edit
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive disabled:opacity-50"
        >
          <Trash2 className="size-3" />
          Remove
        </button>
      </div>

      {openSection === "email" ? (
        <EmailDraft
          recommender={recommender}
          isPro={isPro}
          onLocalDraft={onLocalDraft}
        />
      ) : null}

      {openSection === "resume" ? (
        <ResumeSection
          recommender={recommender}
          packet={packet}
          isPro={isPro}
        />
      ) : null}
    </div>
  );
}

function EmailDraft({
  recommender,
  isPro,
  onLocalDraft,
}: {
  recommender: Recommender;
  isPro: boolean;
  onLocalDraft: (id: string, draft: RecommenderEmailDraft) => void;
}) {
  const router = useRouter();
  const draft = recommender.email_draft;
  const [subject, setSubject] = useState(draft?.subject ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, startSave] = useTransition();
  const [savedOk, setSavedOk] = useState(false);

  const dirty = draft
    ? subject !== draft.subject || body !== draft.body
    : false;

  async function generate() {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/rec-letters/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recommenderId: recommender.id }),
      });
      const data = (await res.json()) as {
        email?: { subject: string; body: string };
        generatedAt?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.email) {
        setError(data.error ?? "Couldn't draft the email. Please try again.");
        return;
      }
      setSubject(data.email.subject);
      setBody(data.email.body);
      onLocalDraft(recommender.id, {
        subject: data.email.subject,
        body: data.email.body,
        generatedAt: data.generatedAt ?? new Date().toISOString(),
        model: data.model ?? null,
      });
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  async function copy() {
    try {
      const text = subject ? `Subject: ${subject}\n\n${body}` : body;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked — no-op
    }
  }

  function save() {
    startSave(async () => {
      const res = await saveEmailDraft(recommender.id, subject, body);
      if (res.ok) {
        setSavedOk(true);
        setTimeout(() => setSavedOk(false), 1800);
        router.refresh();
      } else {
        setError(res.error ?? "Couldn't save your edits.");
      }
    });
  }

  const mailtoHref = recommender.email
    ? `mailto:${encodeURIComponent(recommender.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : null;

  // Free tier: drafting is Pro. Show an upgrade prompt in place of Generate.
  if (!isPro && !draft) {
    return (
      <div className="mt-3 flex items-start gap-3 rounded-xl border border-brand-teal/20 bg-brand-teal/[0.04] p-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-teal/10">
          <Lock className="size-4 text-brand-teal" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-semibold">
            Draft the ask with Gappy — Pro
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Gappy writes a warm, personalized request email grounded in your
            packet, so you start from a strong draft instead of a blank page.
            Tracking recommenders and Gappy's pointers are free.
          </p>
          <Button asChild size="sm">
            <Link href="/dashboard/billing">
              <Sparkles />
              Upgrade to Pro
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-border bg-muted/30 p-4">
      {!draft && !generating ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Gappy will draft a request email for{" "}
            {recommender.name || "this recommender"} using your packet. You can
            edit it before sending — AppGap never sends it for you.
          </p>
          <Button size="sm" onClick={generate} disabled={generating}>
            <Sparkles />
            Draft with Gappy
          </Button>
        </div>
      ) : null}

      {generating ? (
        <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Gappy is drafting your request…
        </p>
      ) : null}

      {draft || (subject && body) ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor={`subj-${recommender.id}`}
              className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
            >
              Subject
            </label>
            <Input
              id={`subj-${recommender.id}`}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={160}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor={`body-${recommender.id}`}
              className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
            >
              Email
            </label>
            <Textarea
              id={`body-${recommender.id}`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={12}
              className="resize-y leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={copy}>
              {copied ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
            {mailtoHref ? (
              <Button asChild type="button" size="sm" variant="outline">
                <a href={mailtoHref}>
                  <Mail className="size-3.5" />
                  Open in email
                </a>
              </Button>
            ) : null}
            {dirty ? (
              <Button type="button" size="sm" onClick={save} disabled={saving}>
                {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Save edits
              </Button>
            ) : savedOk ? (
              <span className="text-xs font-medium text-brand-teal">Saved</span>
            ) : null}
            {isPro ? (
              <button
                type="button"
                onClick={generate}
                disabled={generating}
                className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-brand-teal disabled:opacity-50"
              >
                <RefreshCw className="size-3" />
                Regenerate
              </button>
            ) : null}
          </div>

          <p className="text-[11px] text-muted-foreground">
            Gappy drafts from your packet and never invents achievements —
            always read it over and make it sound like you before you send.
          </p>
        </div>
      ) : null}

      {error ? (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
