"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Printer,
  Redo2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "~/components/ui/button";
import { buildResumeDoc, newItemId } from "~/lib/rec-letters/resume-doc";
import {
  RESUME_SECTION_TITLES,
  type Recommender,
  type RecommenderPacket,
  type ResumeDoc,
  type ResumeSectionKey,
} from "~/lib/rec-letters/types";
import { useScrollLockedOverlay } from "./use-scroll-locked-overlay";

// The paper-format résumé preview + editor. A full-screen overlay showing a real
// Letter-size page (816 × 1056px, i.e. 8.5 × 11in at 96dpi) that the student
// exports with the browser's print-to-PDF via window.print(). The print CSS
// (.resume-print-root / .resume-page in globals.css) hides everything else so only
// the page prints.
//
// Everything on the page is editable: clicking Edit turns every field into an
// input, lets the student reorder and add/remove sections and list items, and
// keeps an undo/redo history so an accidental move is one click (or Ctrl/Cmd+Z) to
// reverse. Edits are held in a ResumeDoc and persisted on Save; un-customized
// résumés render from a document built live from the packet, so they still reflect
// profile changes until the student customizes them.

const ZOOM_STEPS = [0.6, 0.75, 0.9, 1, 1.1, 1.25];

// Coalesce consecutive keystrokes in the same field into one history entry, so
// undo steps back by edit rather than by character.
const COALESCE_MS = 700;

export function ResumePreview({
  recommender,
  packet,
  summary,
  note,
  initialDoc,
  onSaveDoc,
  onClose,
}: {
  recommender: Recommender;
  packet: RecommenderPacket;
  summary: string;
  note: string;
  /** The student's saved document, or null to build one live from the packet. */
  initialDoc: ResumeDoc | null;
  /** Persist the edited document; returns true on success. */
  onSaveDoc: (doc: ResumeDoc) => Promise<boolean>;
  onClose: () => void;
}) {
  const [zoomIdx, setZoomIdx] = useState(3); // 1.0
  const zoom = ZOOM_STEPS[zoomIdx];
  const viewportRef = useRef<HTMLDivElement>(null);

  // Freeze the background and scroll the paper on the wheel; restore on close.
  useScrollLockedOverlay(viewportRef, onClose);

  // The saved document (what view mode shows, and what Cancel reverts to). Built
  // once from the stored doc or live from the packet + current prose.
  const [savedDoc, setSavedDoc] = useState<ResumeDoc>(
    () => initialDoc ?? buildResumeDoc(packet, summary, note),
  );

  // Edit state: an undo/redo history of the working document.
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState<ResumeDoc[]>([savedDoc]);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const coalesce = useRef<{ tag: string; at: number }>({ tag: "", at: 0 });

  const doc = history[index];
  const canUndo = index > 0;
  const canRedo = index < history.length - 1;
  const shown = editing ? doc : savedDoc;

  // Push a new document state onto the history. When `tag` matches the previous
  // edit within COALESCE_MS (e.g. typing in the same field), replace the top entry
  // instead of adding one, so undo is per-edit. Structural ops pass a unique tag.
  function apply(next: ResumeDoc, tag: string) {
    const now = Date.now();
    const merge =
      tag !== "" &&
      tag === coalesce.current.tag &&
      now - coalesce.current.at < COALESCE_MS;
    coalesce.current = { tag, at: now };
    setHistory((h) => {
      const base = h.slice(0, index + 1);
      if (merge && base.length > 0) return [...base.slice(0, -1), next];
      return [...base, next];
    });
    if (!merge) setIndex((i) => i + 1);
  }

  function undo() {
    if (!canUndo) return;
    coalesce.current = { tag: "", at: 0 };
    setIndex((i) => Math.max(0, i - 1));
  }
  function redo() {
    if (!canRedo) return;
    coalesce.current = { tag: "", at: 0 };
    setIndex((i) => Math.min(history.length - 1, i + 1));
  }

  // Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z or Ctrl+Y to redo — only while editing,
  // and not when the user is mid-word in a field (let native text undo win there).
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      const target = e.target as HTMLElement | null;
      const inField = Boolean(target?.closest("textarea, input"));
      if (k === "z" && !inField) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (k === "y" && !inField) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function startEdit() {
    setHistory([savedDoc]);
    setIndex(0);
    coalesce.current = { tag: "", at: 0 };
    setSaveErr(null);
    setEditing(true);
  }
  function cancelEdit() {
    setEditing(false);
    setSaveErr(null);
  }
  async function saveEdit() {
    setSaving(true);
    setSaveErr(null);
    try {
      const ok = await onSaveDoc(doc);
      if (ok) {
        setSavedDoc(doc);
        setEditing(false);
      } else {
        setSaveErr("Couldn't save your edits.");
      }
    } catch {
      setSaveErr("Couldn't save your edits.");
    } finally {
      setSaving(false);
    }
  }

  // ─── Field + structural mutations (each tagged for history granularity) ───────
  // Built fresh each render over the current `doc`; ResumePage is not memoized, so
  // there is nothing to gain from memoizing these handlers.
  const moveInArray = <T,>(arr: T[], i: number, dir: -1 | 1): T[] => {
    const j = i + dir;
    if (j < 0 || j >= arr.length) return arr;
    const copy = [...arr];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  };
  const edit: EditApi = {
    setField: (key, value) =>
      apply({ ...doc, [key]: value }, `field:${String(key)}`),
    setActivity: (id, key, value) =>
      apply(
        {
          ...doc,
          activities: doc.activities.map((a) =>
            a.id === id ? { ...a, [key]: value } : a,
          ),
        },
        `act:${id}:${key}`,
      ),
    setAward: (id, key, value) =>
      apply(
        {
          ...doc,
          awards: doc.awards.map((a) =>
            a.id === id ? { ...a, [key]: value } : a,
          ),
        },
        `awd:${id}:${key}`,
      ),
    moveActivity: (i, dir) =>
      apply(
        { ...doc, activities: moveInArray(doc.activities, i, dir) },
        "struct",
      ),
    removeActivity: (id) =>
      apply(
        { ...doc, activities: doc.activities.filter((a) => a.id !== id) },
        "struct",
      ),
    addActivity: () =>
      apply(
        {
          ...doc,
          activities: [
            ...doc.activities,
            { id: newItemId("act"), title: "", role: "", description: "" },
          ],
        },
        "struct",
      ),
    moveAward: (i, dir) =>
      apply({ ...doc, awards: moveInArray(doc.awards, i, dir) }, "struct"),
    removeAward: (id) =>
      apply(
        { ...doc, awards: doc.awards.filter((a) => a.id !== id) },
        "struct",
      ),
    addAward: () =>
      apply(
        {
          ...doc,
          awards: [
            ...doc.awards,
            { id: newItemId("awd"), name: "", detail: "" },
          ],
        },
        "struct",
      ),
    moveSection: (i, dir) =>
      apply(
        { ...doc, sectionOrder: moveInArray(doc.sectionOrder, i, dir) },
        "struct",
      ),
  };

  // Portal to <body> so the overlay escapes the workspace grid's `relative z-10`
  // stacking context — otherwise the sticky navbar (z-50) paints over the toolbar.
  const overlay = (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black/60 backdrop-blur-sm">
      {/* Toolbar (never printed) */}
      <div className="flex items-center gap-2 border-b border-white/10 bg-card px-4 py-2.5 print:hidden">
        <Button variant="outline" size="sm" onClick={onClose}>
          <ArrowLeft className="size-3.5" />
          Back
        </Button>
        <p className="text-sm font-semibold">
          Résumé
          {recommender.name ? (
            <span className="text-muted-foreground">
              {" "}
              · for {recommender.name}
            </span>
          ) : null}
        </p>

        {editing ? (
          <div className="ml-3 flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="size-7"
              aria-label="Undo"
              disabled={!canUndo}
              onClick={undo}
            >
              <Undo2 className="size-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-7"
              aria-label="Redo"
              disabled={!canRedo}
              onClick={redo}
            >
              <Redo2 className="size-3.5" />
            </Button>
          </div>
        ) : null}

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Zoom out"
            disabled={zoomIdx === 0}
            onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
          >
            <Minus className="size-3.5" />
          </Button>
          <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Zoom in"
            disabled={zoomIdx === ZOOM_STEPS.length - 1}
            onClick={() =>
              setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))
            }
          >
            <Plus className="size-3.5" />
          </Button>
        </div>

        {editing ? (
          <>
            {saveErr ? (
              <span className="text-xs text-destructive">{saveErr}</span>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={cancelEdit}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={saveEdit} disabled={saving}>
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Check className="size-3.5" />
              )}
              Save
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" size="sm" onClick={startEdit}>
              <Pencil className="size-3.5" />
              Edit
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="size-3.5" />
              Export PDF
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={onClose}
          aria-label="Close"
        >
          <X className="size-4" />
        </Button>
      </div>

      {/* Hint row while editing */}
      {editing ? (
        <div className="border-b border-white/10 bg-card/80 px-4 py-1.5 text-center text-[11px] text-muted-foreground print:hidden">
          Click any field to edit. Use the arrows to reorder, and Undo if you
          move something by mistake.
        </div>
      ) : null}

      {/* Scrollable page viewport */}
      <div
        ref={viewportRef}
        className="min-h-0 flex-1 overflow-auto overscroll-contain px-4 py-6"
      >
        <div
          className="resume-print-root mx-auto flex flex-col items-center"
          style={{ "--resume-zoom": zoom } as CSSProperties}
        >
          <ResumePage
            doc={shown}
            recommender={recommender}
            editing={editing}
            edit={edit}
          />
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(overlay, document.body);
}

type EditApi = {
  setField: (key: keyof ResumeDoc, value: string) => void;
  setActivity: (
    id: string,
    key: "title" | "role" | "description",
    value: string,
  ) => void;
  setAward: (id: string, key: "name" | "detail", value: string) => void;
  moveActivity: (i: number, dir: -1 | 1) => void;
  removeActivity: (id: string) => void;
  addActivity: () => void;
  moveAward: (i: number, dir: -1 | 1) => void;
  removeAward: (id: string) => void;
  addAward: () => void;
  moveSection: (i: number, dir: -1 | 1) => void;
};

const FIELD =
  "w-full rounded border border-dashed border-[#9fb3c0] bg-[#f7fafc] px-1.5 py-1 outline-none focus:border-[#2b5563] focus:ring-1 focus:ring-[#2b5563]";

function SectionTitle({
  title,
  editing,
  sectionIndex,
  sectionCount,
  onMove,
  action,
}: {
  title: string;
  editing: boolean;
  sectionIndex: number;
  sectionCount: number;
  onMove: (dir: -1 | 1) => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#c7d0db] pb-1">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#2b5563]">
        {title}
      </h2>
      {editing ? (
        <div className="flex items-center gap-1 print:hidden">
          {action}
          <MoveButtons
            canUp={sectionIndex > 0}
            canDown={sectionIndex < sectionCount - 1}
            onMove={onMove}
            label="section"
          />
        </div>
      ) : null}
    </div>
  );
}

function MoveButtons({
  canUp,
  canDown,
  onMove,
  onDelete,
  label,
}: {
  canUp: boolean;
  canDown: boolean;
  onMove: (dir: -1 | 1) => void;
  onDelete?: () => void;
  label: string;
}) {
  return (
    <div className="flex items-center gap-0.5 print:hidden">
      <button
        type="button"
        aria-label={`Move ${label} up`}
        disabled={!canUp}
        onClick={() => onMove(-1)}
        className="rounded border border-[#c7d0db] p-0.5 text-[#4e5a6b] enabled:hover:bg-[#eef2f6] disabled:opacity-30"
      >
        <ArrowUp className="size-3" />
      </button>
      <button
        type="button"
        aria-label={`Move ${label} down`}
        disabled={!canDown}
        onClick={() => onMove(1)}
        className="rounded border border-[#c7d0db] p-0.5 text-[#4e5a6b] enabled:hover:bg-[#eef2f6] disabled:opacity-30"
      >
        <ArrowDown className="size-3" />
      </button>
      {onDelete ? (
        <button
          type="button"
          aria-label={`Remove ${label}`}
          onClick={onDelete}
          className="rounded border border-[#e3b7b7] p-0.5 text-[#b4544f] hover:bg-[#f7ecec]"
        >
          <Trash2 className="size-3" />
        </button>
      ) : null}
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded border border-[#c7d0db] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#2b5563] hover:bg-[#eef2f6] print:hidden"
    >
      <Plus className="size-3" />
      {label}
    </button>
  );
}

function sectionHasContent(key: ResumeSectionKey, doc: ResumeDoc): boolean {
  switch (key) {
    case "summary":
      return Boolean(doc.summary.trim());
    case "education":
      return Boolean(
        doc.school.trim() ||
          doc.grade.trim() ||
          doc.stats.trim() ||
          doc.coursework.trim(),
      );
    case "activities":
      return doc.activities.length > 0;
    case "awards":
      return doc.awards.length > 0;
    case "note":
      return Boolean(doc.note.trim());
  }
}

function ResumePage({
  doc,
  recommender,
  editing,
  edit,
}: {
  doc: ResumeDoc;
  recommender: Recommender;
  editing: boolean;
  edit: EditApi;
}) {
  const order = doc.sectionOrder;

  function renderSection(key: ResumeSectionKey, i: number) {
    // View mode skips empty sections; edit mode shows them all to fill/reorder.
    if (!editing && !sectionHasContent(key, doc)) return null;

    const titleProps = {
      editing,
      sectionIndex: i,
      sectionCount: order.length,
      onMove: (dir: -1 | 1) => edit.moveSection(i, dir),
    };

    switch (key) {
      case "summary":
        return (
          <section key={key}>
            <SectionTitle title="Summary" {...titleProps} />
            {editing ? (
              <textarea
                value={doc.summary}
                onChange={(e) => edit.setField("summary", e.target.value)}
                rows={3}
                placeholder="A short first-person summary."
                className={`${FIELD} text-[13px] leading-relaxed`}
              />
            ) : (
              <p className="text-[13px] leading-relaxed">{doc.summary}</p>
            )}
          </section>
        );

      case "education":
        return (
          <section key={key}>
            <SectionTitle title="Education" {...titleProps} />
            {editing ? (
              <div className="space-y-1.5 text-[12px]">
                <div className="flex gap-1.5">
                  <input
                    value={doc.school}
                    onChange={(e) => edit.setField("school", e.target.value)}
                    placeholder="High school"
                    className={`${FIELD} flex-1 text-[13px] font-semibold`}
                  />
                  <input
                    value={doc.grade}
                    onChange={(e) => edit.setField("grade", e.target.value)}
                    placeholder="Grade"
                    className={`${FIELD} w-28`}
                  />
                </div>
                <input
                  value={doc.stats}
                  onChange={(e) => edit.setField("stats", e.target.value)}
                  placeholder="GPA 3.9 / 4.0 · SAT 1450"
                  className={FIELD}
                />
                <textarea
                  value={doc.coursework}
                  onChange={(e) => edit.setField("coursework", e.target.value)}
                  rows={2}
                  placeholder="Relevant coursework (comma-separated)"
                  className={FIELD}
                />
              </div>
            ) : (
              <>
                {doc.school || doc.grade ? (
                  <p className="text-[13px]">
                    <span className="font-semibold">
                      {doc.school || "High school"}
                    </span>
                    {doc.grade ? (
                      <span className="text-[#4e5a6b]">{` · ${doc.grade}`}</span>
                    ) : null}
                  </p>
                ) : null}
                {doc.stats.trim() ? (
                  <p className="mt-0.5 text-[12px] text-[#4e5a6b]">
                    {doc.stats}
                  </p>
                ) : null}
                {doc.coursework.trim() ? (
                  <p className="mt-1 text-[12px] leading-relaxed text-[#4e5a6b]">
                    <span className="font-semibold text-[#1b2733]">
                      Relevant coursework:{" "}
                    </span>
                    {doc.coursework}
                  </p>
                ) : null}
              </>
            )}
          </section>
        );

      case "activities":
        return (
          <section key={key}>
            <SectionTitle
              title={RESUME_SECTION_TITLES.activities}
              {...titleProps}
              action={
                editing ? (
                  <AddButton label="Add" onClick={edit.addActivity} />
                ) : undefined
              }
            />
            {editing ? (
              <ul className="space-y-2">
                {doc.activities.map((a, ai) => (
                  <li
                    key={a.id}
                    className="flex gap-2 rounded border border-dashed border-[#d8e0e8] p-1.5"
                  >
                    <div className="flex-1 space-y-1">
                      <div className="flex gap-1.5">
                        <input
                          value={a.title}
                          onChange={(e) =>
                            edit.setActivity(a.id, "title", e.target.value)
                          }
                          placeholder="Activity"
                          className={`${FIELD} flex-1 text-[13px] font-semibold`}
                        />
                        <input
                          value={a.role}
                          onChange={(e) =>
                            edit.setActivity(a.id, "role", e.target.value)
                          }
                          placeholder="Role"
                          className={`${FIELD} w-40 text-[12px]`}
                        />
                      </div>
                      <textarea
                        value={a.description}
                        onChange={(e) =>
                          edit.setActivity(a.id, "description", e.target.value)
                        }
                        rows={2}
                        placeholder="What you did and its impact."
                        className={`${FIELD} text-[12px]`}
                      />
                    </div>
                    <MoveButtons
                      canUp={ai > 0}
                      canDown={ai < doc.activities.length - 1}
                      onMove={(dir) => edit.moveActivity(ai, dir)}
                      onDelete={() => edit.removeActivity(a.id)}
                      label="activity"
                    />
                  </li>
                ))}
                {doc.activities.length === 0 ? (
                  <li className="text-[12px] text-[#8a96a6]">
                    No activities yet. Use Add to create one.
                  </li>
                ) : null}
              </ul>
            ) : (
              <ul className="space-y-2">
                {doc.activities.map((a) => (
                  <li key={a.id} className="text-[13px] leading-snug">
                    <p>
                      <span className="font-semibold">{a.title}</span>
                      {a.role ? (
                        <span className="text-[#4e5a6b]">{`, ${a.role}`}</span>
                      ) : null}
                    </p>
                    {a.description ? (
                      <p className="text-[12px] text-[#4e5a6b]">
                        {a.description}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );

      case "awards":
        return (
          <section key={key}>
            <SectionTitle
              title={RESUME_SECTION_TITLES.awards}
              {...titleProps}
              action={
                editing ? (
                  <AddButton label="Add" onClick={edit.addAward} />
                ) : undefined
              }
            />
            {editing ? (
              <ul className="space-y-1.5">
                {doc.awards.map((a, ai) => (
                  <li key={a.id} className="flex items-start gap-2">
                    <div className="flex flex-1 gap-1.5">
                      <input
                        value={a.name}
                        onChange={(e) =>
                          edit.setAward(a.id, "name", e.target.value)
                        }
                        placeholder="Award or honor"
                        className={`${FIELD} flex-1 text-[13px] font-medium`}
                      />
                      <input
                        value={a.detail}
                        onChange={(e) =>
                          edit.setAward(a.id, "detail", e.target.value)
                        }
                        placeholder="National · Grade 11"
                        className={`${FIELD} w-44 text-[12px]`}
                      />
                    </div>
                    <MoveButtons
                      canUp={ai > 0}
                      canDown={ai < doc.awards.length - 1}
                      onMove={(dir) => edit.moveAward(ai, dir)}
                      onDelete={() => edit.removeAward(a.id)}
                      label="award"
                    />
                  </li>
                ))}
                {doc.awards.length === 0 ? (
                  <li className="text-[12px] text-[#8a96a6]">
                    No awards yet. Use Add to create one.
                  </li>
                ) : null}
              </ul>
            ) : (
              <ul className="space-y-1">
                {doc.awards.map((a) => (
                  <li key={a.id} className="text-[13px]">
                    <span className="font-medium">{a.name}</span>
                    {a.detail ? (
                      <span className="text-[#4e5a6b]">{` · ${a.detail}`}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );

      case "note":
        return (
          <section key={key}>
            <SectionTitle
              title={`A note${recommender.name ? ` for ${recommender.name}` : ""}`}
              {...titleProps}
            />
            {editing ? (
              <textarea
                value={doc.note}
                onChange={(e) => edit.setField("note", e.target.value)}
                rows={4}
                placeholder="A short, personal note to your recommender."
                className={`${FIELD} text-[13px] italic leading-relaxed`}
              />
            ) : (
              <p className="whitespace-pre-wrap text-[13px] italic leading-relaxed text-[#32404f]">
                {doc.note}
              </p>
            )}
          </section>
        );
    }
  }

  return (
    <div
      className="resume-page w-[816px] max-w-full shrink-0 bg-white px-16 py-14 text-[#1b2733] shadow-xl"
      style={{ minHeight: "1056px" }}
    >
      {/* Header */}
      <header className="border-b-2 border-[#1b2733] pb-3">
        {editing ? (
          <div className="space-y-1">
            <input
              value={doc.name}
              onChange={(e) => edit.setField("name", e.target.value)}
              placeholder="Your name"
              className={`${FIELD} text-3xl font-bold tracking-tight`}
            />
            <input
              value={doc.headline}
              onChange={(e) => edit.setField("headline", e.target.value)}
              placeholder="Intended major: …"
              className={`${FIELD} text-[13px] text-[#4e5a6b]`}
            />
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight">
              {doc.name || "Your name"}
            </h1>
            {doc.headline.trim() ? (
              <p className="mt-1 text-[13px] text-[#4e5a6b]">{doc.headline}</p>
            ) : null}
          </>
        )}
      </header>

      <div className="mt-6 space-y-6">
        {order.map((key, i) => renderSection(key, i))}
      </div>

      {/* Footer — the student's own document, so it carries their name, not AppGap. */}
      <div className="mt-10 border-t border-[#e2e8f0] pt-2 text-[9px] uppercase tracking-wider text-[#8a96a6]">
        {doc.name ? `${doc.name} · ` : ""}Résumé
      </div>
    </div>
  );
}
