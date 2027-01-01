"use client";

import { FileText, Loader2, Lock, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import {
  REFLECTION_QUESTIONS,
  type Recommender,
  type RecommenderPacket,
  type ReflectionAnswers,
  type ReflectionKey,
  type ResumeDoc,
  reflectionsComplete,
} from "~/lib/rec-letters/types";
import { saveReflections, saveResumeDoc, saveResumeText } from "./actions";
import { ResumePreview } from "./resume-preview";

// The per-recommender résumé workflow: answer a few reflection questions, then
// generate a human-toned résumé (Pro) and export it as a paper-format PDF. The
// reflections are saved first (free) because the generator reads them from the DB;
// the generated summary/note are editable before export so the student can make it
// sound like them.

function normalize(a: ReflectionAnswers): string {
  return JSON.stringify(
    REFLECTION_QUESTIONS.map((q) => (a[q.key] ?? "").trim()),
  );
}

export function ResumeSection({
  recommender,
  packet,
  isPro,
}: {
  recommender: Recommender;
  packet: RecommenderPacket;
  isPro: boolean;
}) {
  const router = useRouter();

  // Seed once from props; no sync effect, so a sibling refresh never wipes edits.
  const [answers, setAnswers] = useState<ReflectionAnswers>(
    recommender.reflections,
  );
  const [resume, setResume] = useState(recommender.resume);
  const [summary, setSummary] = useState(recommender.resume?.summary ?? "");
  const [note, setNote] = useState(recommender.resume?.note ?? "");
  const [resumeDoc, setResumeDoc] = useState<ResumeDoc | null>(
    recommender.resumeDoc,
  );

  const [savingAnswers, startSaveAnswers] = useTransition();
  const [answersSaved, setAnswersSaved] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editingText, setEditingText] = useState(false);
  const [savingText, startSaveText] = useTransition();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const savedAnswers = recommender.reflections;
  const dirty = normalize(answers) !== normalize(savedAnswers);
  const savedComplete = reflectionsComplete(savedAnswers);
  const localComplete = reflectionsComplete(answers);

  function setAnswer(key: ReflectionKey, value: string) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setAnswersSaved(false);
  }

  function saveAnswers() {
    setError(null);
    startSaveAnswers(async () => {
      const res = await saveReflections(recommender.id, {
        chose: answers.chose ?? "",
        moment: answers.moment ?? "",
        meaning: answers.meaning ?? "",
        highlight: answers.highlight ?? "",
        other: answers.other ?? "",
      });
      if (res.ok) {
        setAnswersSaved(true);
        setTimeout(() => setAnswersSaved(false), 1800);
        router.refresh();
      } else {
        setError(res.error ?? "Couldn't save your answers.");
      }
    });
  }

  async function generate() {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/rec-letters/resume", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recommenderId: recommender.id }),
      });
      const data = (await res.json()) as {
        resume?: { summary: string; note: string };
        generatedAt?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.resume) {
        setError(
          data.error ?? "Couldn't generate the résumé. Please try again.",
        );
        return;
      }
      setResume({
        summary: data.resume.summary,
        note: data.resume.note,
        generatedAt: data.generatedAt ?? new Date().toISOString(),
        model: data.model ?? null,
      });
      setSummary(data.resume.summary);
      setNote(data.resume.note);
      // Regenerating discards any prior hand-edited document (the API clears it),
      // so the fresh prose and current profile data build a new document.
      setResumeDoc(null);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  function saveText() {
    startSaveText(async () => {
      const res = await saveResumeText(recommender.id, summary, note);
      if (res.ok) {
        setResume((prev) => (prev ? { ...prev, summary, note } : prev));
        setEditingText(false);
        router.refresh();
      } else {
        setError(res.error ?? "Couldn't save your edits.");
      }
    });
  }

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-border bg-muted/30 p-4">
      {/* Reflection questions */}
      <div className="space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          A few questions (these shape your résumé)
        </p>
        {REFLECTION_QUESTIONS.map((q) => (
          <div key={q.key} className="space-y-1">
            <label
              htmlFor={`refl-${recommender.id}-${q.key}`}
              className="text-xs font-medium"
            >
              {q.label}
              {q.required ? (
                <span className="ml-0.5 text-destructive">*</span>
              ) : null}
            </label>
            <Textarea
              id={`refl-${recommender.id}-${q.key}`}
              value={answers[q.key] ?? ""}
              onChange={(e) => setAnswer(q.key, e.target.value)}
              placeholder={q.placeholder}
              rows={q.rows}
              maxLength={1500}
              className="resize-y text-sm"
            />
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={saveAnswers}
            disabled={savingAnswers || !dirty}
          >
            {savingAnswers ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : null}
            {answersSaved ? "Saved" : "Save answers"}
          </Button>
          {!localComplete ? (
            <span className="text-[11px] text-muted-foreground">
              Answer the starred questions to unlock your résumé.
            </span>
          ) : dirty ? (
            <span className="text-[11px] text-amber-600 dark:text-amber-400">
              Unsaved changes — save to use them.
            </span>
          ) : null}
        </div>
      </div>

      {/* Résumé generation / export */}
      <div className="border-t border-border pt-4">
        {/* The header facts (school, GPA, SAT/ACT) are pulled live from the
            profile, so editing them there updates every résumé — including ones
            already generated. This is how older accounts add a school. */}
        <p className="mb-3 text-[11px] leading-relaxed text-muted-foreground">
          {packet.highSchool ? "Your" : "Add your"} high school, GPA, and
          SAT/ACT show at the top of the résumé.{" "}
          <Link
            href="/dashboard/profile/edit"
            className="font-medium text-brand-teal hover:underline"
          >
            {packet.highSchool
              ? "Edit them in your profile"
              : "Add them in your profile"}
          </Link>
          {packet.highSchool ? "" : " to show them here."}
        </p>

        {!isPro ? (
          <div className="flex items-start gap-3 rounded-xl border border-brand-teal/20 bg-brand-teal/[0.04] p-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-teal/10">
              <Lock className="size-4 text-brand-teal" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm font-semibold">
                Generate a résumé PDF — Pro
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Turn your answers into a clean, paper-format résumé you can
                export and hand to {recommender.name || "your recommender"}.
                Answering the questions and tracking recommenders stays free.
              </p>
              <Button asChild size="sm">
                <Link href="/dashboard/billing">
                  <Sparkles />
                  Upgrade to Pro
                </Link>
              </Button>
            </div>
          </div>
        ) : resume ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setPreviewOpen(true)}>
                <FileText className="size-3.5" />
                Preview &amp; export PDF
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditingText((v) => !v)}
              >
                {editingText ? "Done editing" : "Edit text"}
              </Button>
              <button
                type="button"
                onClick={generate}
                disabled={generating || !savedComplete}
                className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-brand-teal disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <RefreshCw className="size-3" />
                )}
                Regenerate
              </button>
            </div>

            {editingText ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor={`sum-${recommender.id}`}
                    className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
                  >
                    Summary
                  </label>
                  <Textarea
                    id={`sum-${recommender.id}`}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    rows={3}
                    className="resize-y text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={`note-${recommender.id}`}
                    className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
                  >
                    Note to {recommender.name || "your recommender"}
                  </label>
                  <Textarea
                    id={`note-${recommender.id}`}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={4}
                    className="resize-y text-sm"
                  />
                </div>
                <Button size="sm" onClick={saveText} disabled={savingText}>
                  {savingText ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : null}
                  Save edits
                </Button>
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Generated from your packet and answers. Reads as your own
                writing with no em dashes. Edit anything before you export.
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Once your answers are saved, generate a one-page résumé for{" "}
              {recommender.name || "this recommender"} and export it as a PDF.
            </p>
            <Button
              size="sm"
              onClick={generate}
              disabled={generating || !savedComplete || dirty}
            >
              {generating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <FileText className="size-3.5" />
              )}
              Generate résumé
            </Button>
            {!savedComplete ? (
              <span className="text-[11px] text-muted-foreground">
                Answer and save the starred questions first.
              </span>
            ) : null}
          </div>
        )}

        {error ? (
          <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      {previewOpen ? (
        <ResumePreview
          recommender={recommender}
          packet={packet}
          summary={summary}
          note={note}
          initialDoc={resumeDoc}
          onSaveDoc={async (doc) => {
            const res = await saveResumeDoc(recommender.id, doc);
            if (!res.ok) return false;
            // Keep local state in step: the document is now the source of truth,
            // and its prose mirrors into summary/note (and the "Edit text" panel).
            setResumeDoc(doc);
            setResume((prev) =>
              prev ? { ...prev, summary: doc.summary, note: doc.note } : prev,
            );
            setSummary(doc.summary);
            setNote(doc.note);
            router.refresh();
            return true;
          }}
          onClose={() => setPreviewOpen(false)}
        />
      ) : null}
    </div>
  );
}
