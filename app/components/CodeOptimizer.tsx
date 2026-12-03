"use client";

import { useEffect, useRef, useState } from "react";
import { LuArrowRight, LuGauge, LuLoader2, LuSparkles } from "react-icons/lu";
import { toast } from "sonner";
import { languages } from "../lib/languages";
import { isStoredString, recordWorkspaceHistory, usePersistentState } from "../lib/workspace-history";
import {
  isOptimizationResult,
  optimizationGoals,
  type OptimizationGoal,
  type OptimizationResult,
} from "../types/optimizer";
import type { GroqModel } from "../types/types";
import { CodeBlock } from "./CodeBlock";
import { LanguageSelect } from "./LanguageSelect";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

export function CodeOptimizer({
  model,
  onUseOptimized,
}: {
  model: GroqModel;
  onUseOptimized: (language: string, code: string) => void;
}) {
  const [code, setCode] = usePersistentState("optimizer.code", "", isStoredString);
  const [language, setLanguage] = usePersistentState(
    "optimizer.language",
    "",
    (value): value is string =>
      value === "" || (typeof value === "string" && languages.some((item) => item === value)),
  );
  const [goal, setGoal] = usePersistentState<OptimizationGoal>(
    "optimizer.goal",
    "balanced",
    (value): value is OptimizationGoal =>
      optimizationGoals.some((item) => item.value === value),
  );
  const [instructions, setInstructions] = usePersistentState("optimizer.instructions", "", isStoredString);
  const [result, setResult] = usePersistentState<OptimizationResult | null>(
    "optimizer.result",
    null,
    (value): value is OptimizationResult | null => value === null || isOptimizationResult(value),
  );
  const [detecting, setDetecting] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("Paste code to detect its language, or select one manually.");
  const detectionRequest = useRef<AbortController | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => detectionRequest.current?.abort(), []);

  useEffect(() => {
    if (!result) return;
    const frame = requestAnimationFrame(() => {
      outputRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [result]);

  function cancelDetection() {
    detectionRequest.current?.abort();
    detectionRequest.current = null;
    setDetecting(false);
  }

  async function detectLanguage(nextCode: string) {
    cancelDetection();
    setLanguage("");
    setResult(null);
    if (!nextCode.trim() || nextCode.length > 12000) {
      setStatus("Enter code of up to 12,000 characters, then detect or select a language.");
      return;
    }
    const controller = new AbortController();
    detectionRequest.current = controller;
    setDetecting(true);
    setStatus("Detecting language...");
    try {
      const response = await fetch("/api/detect-language", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: nextCode, model }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error((await response.text()) || "Language detection failed.");
      const payload: unknown = await response.json();
      if (detectionRequest.current !== controller) return;
      if (typeof payload !== "object" || payload === null || !("language" in payload)) {
        throw new Error("Language detection returned an invalid response.");
      }
      if (payload.language === null) {
        setStatus("Language could not be determined. Select it manually.");
      } else if (
        typeof payload.language === "string" &&
        languages.some((item) => item === payload.language)
      ) {
        setLanguage(payload.language);
        setStatus(`Detected ${payload.language}. You can change it if needed.`);
      } else {
        throw new Error("Language detection returned an invalid response.");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof Error ? error.message : "Language detection failed.";
      setStatus(message);
      toast.error(message);
    } finally {
      if (detectionRequest.current === controller) {
        detectionRequest.current = null;
        setDetecting(false);
      }
    }
  }

  async function optimize() {
    if (!code.trim() || code.length > 12000) {
      toast.error("Enter code of up to 12,000 characters.");
      return;
    }
    if (!language) {
      toast.error("Detect or select the code language first.");
      return;
    }
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language, goal, instructions, model }),
      });
      if (!response.ok) throw new Error((await response.text()) || "Optimization failed.");
      const payload: unknown = await response.json();
      if (!isOptimizationResult(payload)) {
        throw new Error("Optimization returned an invalid response. Please try again.");
      }
      setResult(payload);
      try {
        recordWorkspaceHistory({
          feature: "optimizer",
          title: `${language} · ${optimizationGoals.find((item) => item.value === goal)?.label || "Balanced"}`,
          detail: payload.summary.slice(0, 100),
          preview: payload.code.slice(0, 320),
          values: {
            "optimizer.code": code,
            "optimizer.language": language,
            "optimizer.goal": goal,
            "optimizer.instructions": instructions,
            "optimizer.result": payload,
            "selected-model": model,
          },
        });
      } catch (error) {
        console.error("Could not save optimization history:", error);
        toast.error("Optimization ready, but history could not be saved.");
      }
      toast.success("Optimized code ready. Review the changes before using it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Optimization failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card id="optimizer" className="relative overflow-hidden border-amber-400/20 bg-card/85 shadow-xl shadow-amber-950/20 backdrop-blur">
      <div className="pointer-events-none absolute -right-16 top-0 h-52 w-52 rounded-full bg-amber-400/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-0 h-40 w-40 rounded-full bg-orange-400/10 blur-3xl" />
      <CardHeader className="relative space-y-2">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-400 shadow-lg shadow-amber-500/10">
            <LuGauge size={18} />
          </span>
          <div>
            <CardTitle>Code Optimizer</CardTitle>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-400/80">
              Refinement workspace
            </p>
          </div>
        </div>
        <CardDescription>
          Paste code for automatic language detection, then improve it while preserving its intended behavior.
        </CardDescription>
      </CardHeader>
      <CardContent className="relative space-y-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.45fr)]">
          <div className="space-y-2">
            <Label>Code to optimize</Label>
            <CodeBlock
              code={code}
              language={language}
              editable={!pending}
              onChange={(value) => {
                setCode(value);
                setResult(null);
                if (!detecting && value.trim()) setStatus("Code changed. Detect again or keep the selected language.");
              }}
              onPaste={detectLanguage}
            />
            <p className="text-xs text-muted-foreground" aria-live="polite">{status}</p>
          </div>
          <div className="space-y-4">
            <LanguageSelect
              label="Code language"
              language={language}
              includeNaturalLanguage={false}
              disabled={pending}
              onChange={(value) => {
                cancelDetection();
                setLanguage(value);
                setResult(null);
                setStatus("Language selected manually.");
              }}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-xl border-amber-400/50 bg-transparent text-amber-400 hover:border-amber-400 hover:bg-amber-400/10 hover:text-amber-300"
              disabled={pending || detecting || !code.trim() || code.length > 12000}
              onClick={() => detectLanguage(code)}
            >
              {detecting ? <><LuLoader2 className="animate-spin" /> Detecting...</> : "Detect language"}
            </Button>
            <div className="space-y-1">
              <Label>Optimization goal</Label>
              <Select
                value={goal}
                disabled={pending}
                onValueChange={(value) => {
                  if (optimizationGoals.some((item) => item.value === value)) {
                    setGoal(value as OptimizationGoal);
                    setResult(null);
                  }
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {optimizationGoals.map((item) => (
                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {optimizationGoals.find((item) => item.value === goal)?.description}
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="optimization-instructions">Constraints (optional)</Label>
              <Textarea
                id="optimization-instructions"
                className="min-h-24"
                maxLength={1000}
                value={instructions}
                disabled={pending}
                placeholder="For example: avoid new dependencies or preserve a specific API."
                onChange={(event) => {
                  setInstructions(event.target.value);
                  setResult(null);
                }}
              />
            </div>
          </div>
        </div>
        <Button
          type="button"
          className="min-w-44 rounded-xl border border-amber-400/50 bg-transparent text-amber-400 shadow-none hover:border-amber-400 hover:bg-amber-400/10 hover:text-amber-300"
          disabled={pending || detecting || !language || !code.trim() || code.length > 12000}
          onClick={optimize}
        >
          {pending ? <><LuLoader2 className="animate-spin" /> Optimizing...</> : <><LuSparkles /> Optimize code</>}
        </Button>
        <p className="text-xs text-muted-foreground">
          Review the result carefully. Optimization may not preserve every runtime characteristic, and performance is not measured automatically.
        </p>
        {result && (
          <div ref={outputRef} className="scroll-mt-24 grid gap-4 lg:grid-cols-2">
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Optimized code</h3>
                <span className="text-xs font-medium text-amber-400">{language}</span>
              </div>
              <CodeBlock code={result.code} language={language} />
              <Button
                type="button"
                variant="outline"
                className="rounded-xl border-amber-400/50 bg-transparent text-amber-400 hover:border-amber-400 hover:bg-amber-400/10 hover:text-amber-300"
                onClick={() => onUseOptimized(language, result.code)}
              >
                Use in Code Shifter
                <LuArrowRight size={14} />
              </Button>
            </section>
            <section className="space-y-3 rounded-2xl border border-amber-400/20 bg-amber-500/[0.04] p-4">
              <div>
                <h3 className="text-sm font-semibold">Optimization summary</h3>
                <p className="mt-2 text-sm text-muted-foreground">{result.summary}</p>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-400">Changes made</h4>
                <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                  {result.improvements.map((improvement, index) => (
                    <li key={`${index}-${improvement.slice(0, 24)}`}>{improvement}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
