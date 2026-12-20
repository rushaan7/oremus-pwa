"use client";

import { useState, type FormEvent } from "react";
import { Check, CheckCircle2, Circle, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  createIntention,
  deleteIntention,
  toggleIntentionStatus,
  updateIntention,
} from "@/lib/db";
import { cn } from "@/lib/utils/cn";
import type { PersonalIntention } from "@/types";
import { PaperCard } from "@/components/ui/PaperCard";
import { SegmentedToggle, type SegmentedOption } from "@/components/ui/SegmentedToggle";

type FilterMode = "all" | "pending" | "answered";

const FILTER_OPTIONS: readonly SegmentedOption<FilterMode>[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "answered", label: "Answered" },
];

interface IntentionsPanelProps {
  intentions: PersonalIntention[];
  activeIntentionId?: string;
  onAttachIntention: (intention: PersonalIntention | null) => void;
  onChanged: () => Promise<void> | void;
}

export function IntentionsPanel({
  intentions,
  activeIntentionId,
  onAttachIntention,
  onChanged,
}: IntentionsPanelProps) {
  const [filter, setFilter] = useState<FilterMode>("all");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const filtered = intentions.filter((item) => {
    if (filter === "all") return true;
    return item.status === filter;
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a short prayer intention first.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await createIntention({ title: trimmed, notes });
      setTitle("");
      setNotes("");
      await onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save intention.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (item: PersonalIntention) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditNotes(item.notes ?? "");
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    await updateIntention(id, { title: trimmed, notes: editNotes });
    if (activeIntentionId === id) {
      const updated = intentions.find((i) => i.id === id);
      if (updated) {
        onAttachIntention({
          ...updated,
          title: trimmed,
          notes: editNotes.trim() || undefined,
        });
      }
    }
    setEditingId(null);
    await onChanged();
  };

  const handleToggleStatus = async (id: string) => {
    await toggleIntentionStatus(id);
    await onChanged();
  };

  const handleDelete = async (id: string) => {
    if (activeIntentionId === id) {
      onAttachIntention(null);
    }
    await deleteIntention(id);
    await onChanged();
  };

  return (
    <div className="space-y-6">
      {/* Add Intention Form */}
      <PaperCard padding="md" className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-normal text-ink">
            Private Prayer Intentions
          </h2>
          <p className="text-xs leading-relaxed text-muted">
            Stored strictly locally inside IndexedDB on this device. Attach any
            intention to your current Rosary or mark petitions as answered.
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label
              htmlFor="new-intention-title"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Intention
            </label>
            <input
              id="new-intention-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="For peace in our family, for a friend's recovery..."
              maxLength={160}
              className="min-h-[44px] w-full rounded-md border border-hairline bg-page px-3 py-2 text-sm text-ink placeholder:text-muted/70"
            />
          </div>

          <div>
            <label
              htmlFor="new-intention-notes"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Notes (optional)
            </label>
            <textarea
              id="new-intention-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={400}
              placeholder="Optional personal reflection or names..."
              className="w-full rounded-md border border-hairline bg-page px-3 py-2 text-sm text-ink placeholder:text-muted/70"
            />
          </div>

          {error ? <p className="text-xs text-rubric">{error}</p> : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-elevated disabled:opacity-50"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Save Intention</span>
          </button>
        </form>
      </PaperCard>

      {/* Filter + List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="tabular-nums text-xs font-medium uppercase tracking-[0.14em] text-muted">
            {filtered.length} {filtered.length === 1 ? "Intention" : "Intentions"}
          </p>
          <SegmentedToggle
            label="Filter intentions"
            value={filter}
            options={FILTER_OPTIONS}
            onChange={setFilter}
            compact
          />
        </div>

        {filtered.length === 0 ? (
          <PaperCard padding="lg" className="text-center">
            <p lang="la" className="font-serif text-lg italic text-muted">
              Orémus
            </p>
            <p className="mt-2 text-sm text-muted">
              {intentions.length === 0
                ? "No personal intentions recorded yet. Add one above to offer your chaplet."
                : `No ${filter} intentions found.`}
            </p>
          </PaperCard>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const isAttached = activeIntentionId === item.id;
              const isEditing = editingId === item.id;
              const isAnswered = item.status === "answered";

              return (
                <PaperCard
                  key={item.id}
                  padding="sm"
                  liturgicalRibbon={isAttached}
                  className="space-y-3"
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        aria-label="Edit intention title"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="min-h-[44px] w-full rounded-md border border-hairline bg-page px-3 py-2 text-sm text-ink"
                      />
                      <textarea
                        aria-label="Edit intention notes"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        rows={2}
                        className="w-full rounded-md border border-hairline bg-page px-3 py-2 text-sm text-ink"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(item.id)}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-liturgical bg-page px-3 py-1.5 text-xs font-medium text-ink"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-page px-3 py-1.5 text-xs text-muted hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                isAnswered
                                  ? "border-liturgical/50 bg-page text-ink"
                                  : "border-hairline bg-page text-muted",
                              )}
                            >
                              {isAnswered ? (
                                <CheckCircle2
                                  className="h-3 w-3 text-liturgical"
                                  strokeWidth={1.5}
                                />
                              ) : (
                                <Circle className="h-3 w-3" strokeWidth={1.5} />
                              )}
                              <span>
                                {isAnswered ? "Answered" : "Pending"}
                              </span>
                            </span>
                            <span className="tabular-nums text-[11px] text-muted">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="font-serif text-lg text-ink">
                            {item.title}
                          </p>
                          {item.notes ? (
                            <p className="text-xs leading-relaxed text-muted">
                              {item.notes}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-hairline/70 pt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            onAttachIntention(isAttached ? null : item)
                          }
                          className={cn(
                            "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
                            isAttached
                              ? "border-liturgical bg-page text-ink"
                              : "border-hairline bg-page text-muted hover:text-ink",
                          )}
                        >
                          <span>
                            {isAttached ? "Attached to Session" : "Pray For This"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(item.id)}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-page px-3 text-xs text-ink hover:bg-elevated"
                        >
                          <span>
                            {isAnswered ? "Mark Pending" : "Mark Answered"}
                          </span>
                        </button>

                        <button
                          type="button"
                          aria-label={`Edit intention ${item.title}`}
                          onClick={() => handleStartEdit(item)}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-hairline bg-page text-muted hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>

                        <button
                          type="button"
                          aria-label={`Delete intention ${item.title}`}
                          onClick={() => void handleDelete(item.id)}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-hairline bg-page text-muted hover:text-rubric"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </>
                  )}
                </PaperCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
