"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LuArrowRight, LuHistory, LuPencil, LuSearch, LuTrash2, LuX } from "react-icons/lu";
import { toast } from "sonner";
import {
  deleteWorkspaceHistoryEntry,
  readWorkspaceHistory,
  renameWorkspaceHistoryEntry,
  restoreWorkspaceHistoryEntry,
  type WorkspaceHistoryEntry,
  type WorkspaceHistoryFeature,
} from "../lib/workspace-history";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const featureTarget: Record<WorkspaceHistoryFeature, string> = {
  shifter: "workspace",
  explain: "explainer",
  optimizer: "optimizer",
  snippets: "snippets",
  projects: "projects",
};

export function WorkspaceHistory({
  onOpenFeature,
}: {
  onOpenFeature: (feature: WorkspaceHistoryFeature) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [entries, setEntries] = useState<WorkspaceHistoryEntry[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const filteredEntries = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return entries;
    return entries.filter((entry) =>
      [entry.title, entry.detail, entry.preview].some((value) =>
        value.toLowerCase().includes(search),
      ),
    );
  }, [entries, query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function refresh() {
    try {
      setEntries(readWorkspaceHistory());
    } catch (error) {
      console.error("Could not read workspace history:", error);
      toast.error(error instanceof Error ? error.message : "Could not read workspace history.");
    }
  }

  useEffect(() => {
    const update = () => {
      if (open) refresh();
    };
    window.addEventListener("codeshifter:history-updated", update);
    return () => window.removeEventListener("codeshifter:history-updated", update);
  }, [open]);

  function showHistory() {
    refresh();
    setQuery("");
    setOpen(true);
  }

  function openEntry(entry: WorkspaceHistoryEntry) {
    try {
      restoreWorkspaceHistoryEntry(entry);
      onOpenFeature(entry.feature);
      setOpen(false);
      requestAnimationFrame(() => {
        document.getElementById(featureTarget[entry.feature])?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start",
        });
      });
      toast.success(`Restored "${entry.title}".`);
    } catch (error) {
      console.error("Could not restore workspace history:", error);
      toast.error("Could not restore this saved run.");
    }
  }

  function renameEntry(entry: WorkspaceHistoryEntry) {
    const title = window.prompt("Rename this saved run:", entry.title);
    if (title === null) return;
    try {
      renameWorkspaceHistoryEntry(entry.id, title);
      refresh();
      toast.success("History entry renamed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not rename history entry.");
    }
  }

  function deleteEntry(entry: WorkspaceHistoryEntry) {
    if (!window.confirm(`Delete "${entry.title}" from history?`)) return;
    try {
      deleteWorkspaceHistoryEntry(entry.id);
      refresh();
      toast.success("History entry deleted.");
    } catch (error) {
      console.error("Could not delete workspace history:", error);
      toast.error("Could not delete this history entry.");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={showHistory}
        aria-label="Open saved workspace history"
        title="Open saved workspace history"
        className="mb-0.5 h-10 shrink-0 rounded-md border-border/60 text-muted-foreground hover:border-primary/50 hover:bg-primary/10 hover:text-foreground"
      >
        <LuHistory size={15} />
        <span className="hidden sm:inline">History</span>
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby="history-title"
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
        className="fixed inset-0 m-auto w-[min(94vw,46rem)] max-w-none rounded-2xl border border-border/70 bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-background/85 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4 sm:px-6">
          <div>
            <h2 id="history-title" className="text-lg font-semibold">Workspace history</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Search, restore, rename, or delete previous CodeShifter runs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close workspace history"
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LuX size={16} />
          </button>
        </div>
        <div className="border-b border-border/60 px-5 py-3 sm:px-6">
          <div className="relative">
            <LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search workspace history"
              placeholder="Search title, language, result, or description..."
              className="pl-9"
            />
          </div>
        </div>
        <div className="max-h-[min(62vh,34rem)] overflow-y-auto p-4 sm:p-6">
          {filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 px-5 py-12 text-center">
              <LuHistory className="mx-auto text-muted-foreground" size={24} />
              <p className="mt-3 text-sm font-medium">
                {entries.length === 0 ? "No saved runs yet" : "No history entries match your search"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Completed translations, explanations, optimizations, snippets, and projects appear here.
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredEntries.map((entry) => (
                <article key={entry.id} className="rounded-xl border border-border/60 bg-background/50 p-4 transition hover:border-primary/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{entry.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-primary">{entry.detail}</p>
                      <time className="mt-1 block text-[10px] text-muted-foreground" dateTime={entry.createdAt}>
                        {new Date(entry.createdAt).toLocaleString()}
                      </time>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button type="button" size="icon" variant="ghost" onClick={() => renameEntry(entry)} aria-label={`Rename ${entry.title}`} title="Rename">
                        <LuPencil size={14} />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" onClick={() => deleteEntry(entry)} aria-label={`Delete ${entry.title}`} title="Delete" className="hover:bg-destructive/10 hover:text-destructive">
                        <LuTrash2 size={14} />
                      </Button>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-3 whitespace-pre-wrap break-words font-mono text-xs leading-5 text-muted-foreground">
                    {entry.preview}
                  </p>
                  <Button type="button" variant="outline" size="sm" onClick={() => openEntry(entry)} className="mt-3">
                    Restore workspace
                    <LuArrowRight size={14} />
                  </Button>
                </article>
              ))}
            </div>
          )}
        </div>
        <div className="border-t border-border/60 px-5 py-3 text-[11px] text-muted-foreground sm:px-6">
          Up to 50 runs are saved in this browser. This history is cleared with workspace history.
        </div>
      </dialog>
    </>
  );
}
