"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GappyCustomizer } from "~/components/gappy/gappy-customizer";
import { GappyReactive } from "~/components/gappy/gappy-reactive";
import { Button } from "~/components/ui/button";
import type { GappyConfig } from "~/lib/gappy";
import { saveGappyToDb } from "~/lib/gappy-db";

// Account-page surface for customizing Gappy. The parent (a server component)
// supplies the saved config; this client component owns the draft while editing
// and persists to auth metadata on Save, then refreshes so the navbar's Gappy
// updates immediately.
export function GappyCard({ initial }: { initial: GappyConfig }) {
  const router = useRouter();
  const [saved, setSaved] = useState<GappyConfig>(initial);
  const [draft, setDraft] = useState<GappyConfig>(initial);
  const [editing, setEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startEditing() {
    setDraft(saved);
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setDraft(saved);
    setError(null);
    setEditing(false);
  }

  async function save() {
    setIsSaving(true);
    setError(null);
    try {
      await saveGappyToDb(draft);
      setSaved(draft);
      setEditing(false);
      router.refresh();
    } catch {
      setError("Couldn't save your Gappy. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-brand-teal/20 bg-brand-teal/[0.04] px-6 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-teal">
          Your Gappy
        </p>
      </div>

      <div className="p-6">
        {editing ? (
          <div className="space-y-6">
            <GappyCustomizer value={draft} onChange={setDraft} />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={cancel} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={save} disabled={isSaving}>
                {isSaving && <Loader2 className="animate-spin" />}
                Save Gappy
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-5">
            <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-brand-teal/10 ring-1 ring-brand-teal/20">
              <GappyReactive
                config={saved}
                className="size-16"
                title="Your Gappy"
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Meet your Gappy</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Your companion across AppGap. Change its color and add hats,
                glasses, and a shirt.
              </p>
            </div>
            <Button variant="outline" onClick={startEditing}>
              Customize
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
