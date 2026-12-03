"use client";

import { useEffect, useRef, useState } from "react";
import { LuArrowRight, LuHistory, LuX } from "react-icons/lu";
import { toast } from "sonner";
import { isOptimizationResult } from "../types/optimizer";
import { isProjectTemplate } from "../types/workbench";
import { readSavedWorkspaceValue } from "../lib/workspace-history";
import { Button } from "./ui/button";

export type WorkspaceHistoryFeature =
  | "shifter"
  | "explain"
  | "optimizer"
  | "snippets"
  | "projects";

interface HistoryItem {
  feature: WorkspaceHistoryFeature;
  title: string;
  detail: string;
  preview: string;
}

function readString(name: string) {
  const value = readSavedWorkspaceValue(name);
  return typeof value === "string" ? value : "";
}

function preview(value: string) {
  const compact = value.trim().replace(/\s+/g, " ");
  return compact.length > 260 ? `${compact.slice(0, 257)}...` : compact;
}

function loadHistory(): HistoryItem[] {
  const items: HistoryItem[] = [];
  const inputCode = readString("shifter.input-code");
  const outputCode = readString("shifter.output-code");
  if (inputCode.trim() || outputCode.trim()) {
    const inputLanguage = readString("shifter.input-language");
    const outputLanguage = readString("shifter.output-language");
    items.push({
      feature: "shifter",
      title: "Code Shifter",
      detail: [inputLanguage, outputLanguage].filter(Boolean).join(" → ") || "Saved translation workspace",
      preview: preview(outputCode || inputCode),
    });
  }

  const explanation = readString("explainer.answer");
  const explainerCode = readString("explainer.code");
  if (explanation.trim() || explainerCode.trim()) {
    const language = readString("explainer.language");
    items.push({
      feature: "explain",
      title: "Code Explainer",
      detail: language ? `${language} explanation` : "Saved explanation workspace",
      preview: preview(explanation || explainerCode),
    });
  }

  const optimizerCode = readString("optimizer.code");
  const optimization = readSavedWorkspaceValue("optimizer.result");
  if (optimizerCode.trim() || isOptimizationResult(optimization)) {
    items.push({
      feature: "optimizer",
      title: "Code Optimizer",
      detail: `${readString("optimizer.language") || "Code"} optimization`,
      preview: isOptimizationResult(optimization) ? preview(optimization.summary) : preview(optimizerCode),
    });
  }

  const snippet = readString("snippets.result");
  if (snippet.trim()) {
    items.push({
      feature: "snippets",
      title: "Snippet Generator",
      detail: readString("snippets.language") || "Saved snippet",
      preview: preview(snippet),
    });
  }

  const project = readSavedWorkspaceValue("projects.result");
  const projectDescription = readString("projects.description");
  if (isProjectTemplate(project) || (projectDescription && projectDescription !== "A minimal starter project")) {
    items.push({
      feature: "projects",
      title: "Project Starter",
      detail: readString("projects.language") || "Saved project",
      preview: isProjectTemplate(project)
        ? `${project.description} · ${project.files.length} file${project.files.length === 1 ? "" : "s"}`
        : projectDescription,
    });
  }

  return items;
}

export function WorkspaceHistory({
  onOpenFeature,
}: {
  onOpenFeature: (feature: WorkspaceHistoryFeature) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function showHistory() {
    try {
      setItems(loadHistory());
      setOpen(true);
    } catch (error) {
      console.error("Could not read workspace history:", error);
      toast.error("Could not read saved history in this browser.");
    }
  }

  function openFeature(feature: WorkspaceHistoryFeature) {
    onOpenFeature(feature);
    setOpen(false);
    requestAnimationFrame(() => {
      const target = {
        shifter: "workspace",
        explain: "explainer",
        optimizer: "optimizer",
        snippets: "snippets",
        projects: "projects",
      }[feature];
      document.getElementById(target)?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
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
        className="fixed inset-0 m-auto w-[min(94vw,44rem)] max-w-none rounded-2xl border border-border/70 bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-background/85 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4 sm:px-6">
          <div>
            <h2 id="history-title" className="text-lg font-semibold">Saved workspace history</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Resume the latest saved work from any CodeShifter tool.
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
        <div className="max-h-[min(65vh,36rem)] overflow-y-auto p-4 sm:p-6">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 px-5 py-12 text-center">
              <LuHistory className="mx-auto text-muted-foreground" size={24} />
              <p className="mt-3 text-sm font-medium">No saved workspace work yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your latest tool inputs and results will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {items.map((item) => (
                <button
                  key={item.feature}
                  type="button"
                  onClick={() => openFeature(item.feature)}
                  className="group rounded-xl border border-border/60 bg-background/50 p-4 text-left transition hover:border-primary/40 hover:bg-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-primary">{item.detail}</p>
                    </div>
                    <LuArrowRight className="shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" size={16} />
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words font-mono text-xs leading-5 text-muted-foreground">
                    {item.preview}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="border-t border-border/60 px-5 py-3 text-[11px] text-muted-foreground sm:px-6">
          Saved only in this browser. Use the trash control beside the model selector to clear it.
        </div>
      </dialog>
    </>
  );
}
