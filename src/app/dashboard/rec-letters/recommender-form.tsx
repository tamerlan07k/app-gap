"use client";

import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  GRADE_LEVELS,
  type GradeLevel,
  RELATIONSHIP_KINDS,
  RELATIONSHIP_LABELS,
  type Recommender,
  type RelationshipKind,
  SUBJECT_CATEGORIES,
  SUBJECT_CATEGORY_LABELS,
  type SubjectCategory,
} from "~/lib/rec-letters/types";
import { cn } from "~/lib/utils";
import {
  addRecommender,
  type RecommenderInput,
  updateRecommender,
} from "./actions";

const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

// Add/edit form for a single recommender. Mirrors the Activities form: native
// selects styled to match Input, grade toggle buttons, useTransition for the save.
// The subject bucket is only asked for teachers (it drives Gappy's subject-mix and
// STEM-for-engineering coaching); for a coach/employer it would be meaningless.
export function RecommenderForm({
  recommender,
  onSaved,
  onCancel,
}: {
  recommender?: Recommender;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(recommender?.name ?? "");
  const [relationship, setRelationship] = useState<RelationshipKind>(
    recommender?.relationship ?? "teacher",
  );
  const [subject, setSubject] = useState(recommender?.subject ?? "");
  const [subjectCategory, setSubjectCategory] = useState<SubjectCategory | "">(
    recommender?.subjectCategory ?? "",
  );
  const [grades, setGrades] = useState<GradeLevel[]>(recommender?.grades ?? []);
  const [email, setEmail] = useState(recommender?.email ?? "");
  const [knownContext, setKnownContext] = useState(
    recommender?.knownContext ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isTeacher = relationship === "teacher";

  function toggleGrade(g: GradeLevel) {
    setGrades((prev) =>
      prev.includes(g)
        ? prev.filter((x) => x !== g)
        : ([...prev, g].sort() as GradeLevel[]),
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Add the recommender's name.");
      return;
    }

    const input: RecommenderInput = {
      name: name.trim(),
      subject: subject.trim(),
      subjectCategory: isTeacher ? subjectCategory : "",
      relationship,
      grades,
      knownContext: knownContext.trim(),
      email: email.trim(),
      status: recommender?.status ?? "considering",
    };

    startTransition(async () => {
      const res = recommender
        ? await updateRecommender(recommender.id, input)
        : await addRecommender(input);
      if (!res.ok) {
        setError(res.error ?? "Couldn't save this recommender.");
        return;
      }
      onSaved();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-brand-teal/30 bg-brand-teal/[0.03] p-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rec-name">Name</Label>
          <Input
            id="rec-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ms. Rivera"
            maxLength={120}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rec-rel">Relationship</Label>
          <select
            id="rec-rel"
            value={relationship}
            onChange={(e) =>
              setRelationship(e.target.value as RelationshipKind)
            }
            className={selectClass}
          >
            {RELATIONSHIP_KINDS.map((k) => (
              <option key={k} value={k}>
                {RELATIONSHIP_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rec-subject">
            {isTeacher ? "Class / subject" : "Role / context"}
          </Label>
          <Input
            id="rec-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={isTeacher ? "e.g. AP Biology" : "e.g. Robotics coach"}
            maxLength={120}
          />
        </div>

        {isTeacher ? (
          <div className="space-y-1.5">
            <Label htmlFor="rec-cat">Subject area</Label>
            <select
              id="rec-cat"
              value={subjectCategory}
              onChange={(e) =>
                setSubjectCategory(e.target.value as SubjectCategory | "")
              }
              className={selectClass}
            >
              <option value="">Select a subject area…</option>
              {SUBJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {SUBJECT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label>
          {isTeacher ? "Grade(s) they taught you" : "Grade(s) they knew you"}
        </Label>
        <div className="flex flex-wrap gap-2">
          {GRADE_LEVELS.map((g) => {
            const active = grades.includes(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() => toggleGrade(g)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "border-brand-teal bg-brand-teal/10 text-brand-teal"
                    : "border-border text-muted-foreground hover:bg-muted",
                )}
              >
                Grade {g}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Gappy uses this to flag whether your letters come from teachers who
          know your recent work.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rec-email">Email (optional)</Label>
          <Input
            id="rec-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@school.edu"
            maxLength={200}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rec-context">How they know you (optional)</Label>
          <Input
            id="rec-context"
            value={knownContext}
            onChange={(e) => setKnownContext(e.target.value)}
            placeholder="e.g. Taught me two years; advised the science fair"
            maxLength={500}
          />
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {recommender ? "Save changes" : "Add recommender"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
