"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  LuArrowRight,
  LuBinary,
  LuCloudLightning,
  LuCode2,
  LuFileCode2,
  LuFolderPlus,
  LuGauge,
  LuLoader2,
  LuMessageSquare,
  LuShieldCheck,
  LuSparkles,
  LuTrash2,
  LuWorkflow,
  LuZap,
} from "react-icons/lu";
import { toast } from "sonner";
import { CodeBlock } from "./components/CodeBlock";
import { CodeOptimizer } from "./components/CodeOptimizer";
import { CodeExplainer } from "./components/CodeExplainer";
import Footer from "./components/Footer";
import Header from "./components/Header";
import LogoMark from "./components/LogoMark";
import { LanguageSelect } from "./components/LanguageSelect";
import { ModelSelect } from "./components/ModelSelect";
import { PrivacyNotice } from "./components/PrivacyNotice";
import { TextBlock } from "./components/TextBlock";
import { ThemedToaster } from "./components/ThemedToaster";
import { ProjectStarter, SnippetGenerator } from "./components/Workbench";
import { WorkspaceHistory } from "./components/WorkspaceHistory";
import { Badge } from "./components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./components/ui/card";
import { Button } from "./components/ui/button";
import { GroqModel, isGroqModel, TranslateBody } from "./types/types";
import { copyToClipboard } from "./utils/copy";
import { cn } from "@/lib/utils";
import { languages } from "./lib/languages";
import {
  clearSavedWorkspace,
  isStoredBoolean,
  isStoredString,
  recordWorkspaceHistory,
  usePersistentState,
} from "./lib/workspace-history";
import { postTextStream } from "./lib/text-stream";
import { useActionShortcut } from "./lib/keyboard";

type Mode = "code" | "natural";
type Feature = "shifter" | "explain" | "optimizer" | "snippets" | "projects";

const features: { id: Feature; label: string; description: string; icon: typeof LuCode2 }[] = [
  { id: "shifter", label: "Code Shifter", description: "Translate or generate code", icon: LuCode2 },
  { id: "explain", label: "Code Explainer", description: "Understand input or output", icon: LuMessageSquare },
  { id: "optimizer", label: "Code Optimizer", description: "Improve speed and clarity", icon: LuGauge },
  { id: "snippets", label: "Snippet Generator", description: "Create focused examples", icon: LuFileCode2 },
  { id: "projects", label: "Project Starter", description: "Scaffold a small project", icon: LuFolderPlus },
];

const isMode = (value: unknown): value is Mode => value === "code" || value === "natural";
const isFeature = (value: unknown): value is Feature =>
  features.some((feature) => feature.id === value);
const isSavedModel = (value: unknown): value is GroqModel =>
  typeof value === "string" && isGroqModel(value);
const isSavedLanguage = (value: unknown): value is string =>
  typeof value === "string" &&
  (value === "Natural Language" || languages.some((language) => language === value));

export default function HomePage() {
  const [mode, setMode] = usePersistentState<Mode>("shifter.mode", "code", isMode);
  const [inputLanguage, setInputLanguage] = usePersistentState("shifter.input-language", "JavaScript", isSavedLanguage);
  const [outputLanguage, setOutputLanguage] = usePersistentState("shifter.output-language", "Python", isSavedLanguage);
  const [inputCode, setInputCode] = usePersistentState("shifter.input-code", "", isStoredString);
  const [outputCode, setOutputCode] = usePersistentState("shifter.output-code", "", isStoredString);
  const [model, setModel] = usePersistentState<GroqModel>("selected-model", "openai/gpt-oss-120b", isSavedModel);
  const [loading, setLoading] = useState<boolean>(false);
  const translationRequest = useRef<AbortController | null>(null);
  const [streamedOutput, setStreamedOutput] = useState("");
  const [translationError, setTranslationError] = useState("");
  const [hasTranslated, setHasTranslated] = usePersistentState("shifter.has-translated", false, isStoredBoolean);
  const [didCopy, setDidCopy] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [activeFeature, setActiveFeature] = usePersistentState<Feature>("active-feature", "shifter", isFeature);
  const featureTabs = useRef<HTMLButtonElement[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 900);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => () => translationRequest.current?.abort(), []);

  useEffect(() => {
    const switchFeature = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (document.querySelector("dialog[open]")) return;
      const index = Number(event.code.replace("Digit", ""));
      if (!Number.isInteger(index) || index < 1 || index > features.length) return;
      event.preventDefault();
      const feature = features[index - 1].id;
      setActiveFeature(feature);
      requestAnimationFrame(() => featureTabs.current[index - 1]?.focus());
    };
    window.addEventListener("keydown", switchFeature);
    return () => window.removeEventListener("keydown", switchFeature);
  }, [setActiveFeature]);

  const canTranslate = useMemo(() => {
    if (loading) return false;
    if (!inputCode.trim()) return false;
    if (mode === "code" && inputLanguage === outputLanguage) return false;
    return true;
  }, [inputCode, inputLanguage, loading, mode, outputLanguage]);

  const switchMode = (nextMode: Mode) => {
    setMode(nextMode);
    setHasTranslated(false);
    setDidCopy(false);
    setInputCode("");
    setOutputCode("");

    if (nextMode === "natural") {
      setInputLanguage("Natural Language");
      if (outputLanguage === "Natural Language") {
        setOutputLanguage("Python");
      }
      return;
    }

    if (inputLanguage === "Natural Language") {
      setInputLanguage("JavaScript");
    }
  };

  const handleTranslate = async () => {
    if (mode === "code" && inputLanguage === outputLanguage) {
      toast.error("Please select different languages.");
      return;
    }
    if (!inputCode.trim()) {
      toast.error("Please enter some code to translate.");
      return;
    }
    if (inputCode.length > 12000) {
      toast.error(
        `Code is too long. Max 12,000 characters (currently ${inputCode.length}).`,
      );
      return;
    }

    setLoading(true);
    setTranslationError("");
    setStreamedOutput("");
    setOutputCode("");
    setHasTranslated(false);
    setDidCopy(false);

    const body: TranslateBody = {
      inputLanguage,
      outputLanguage,
      inputCode,
      model,
    };

    try {
      const controller = new AbortController();
      translationRequest.current = controller;
      const text = await postTextStream("/api/translate", body, controller.signal, setStreamedOutput);
      if (!text.trim()) {
        toast.error("Empty response received. Please try again.");
        return;
      }

      setOutputCode(text);
      setHasTranslated(true);
      try {
        recordWorkspaceHistory({
          feature: "shifter",
          title: `${inputLanguage} to ${outputLanguage}`,
          detail: model,
          preview: text.slice(0, 320),
          values: {
            "shifter.mode": mode,
            "shifter.input-language": inputLanguage,
            "shifter.output-language": outputLanguage,
            "shifter.input-code": inputCode,
            "shifter.output-code": text,
            "shifter.has-translated": true,
            "selected-model": model,
          },
        });
      } catch (error) {
        console.error("Could not save translation history:", error);
        toast.error("Translation ready, but history could not be saved.");
      }

      const copied = await copyToClipboard(text);
      setDidCopy(copied);
      if (copied) {
        toast.success("Translation complete. Copied to clipboard.");
      } else {
        toast.error("Translation complete, but copy failed.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        toast.message("Translation cancelled.");
        return;
      }
      const message = error instanceof Error ? error.message : "Request failed. Please try again.";
      setTranslationError(message);
      toast.error(message);
    } finally {
      translationRequest.current = null;
      setLoading(false);
    }
  };

  useActionShortcut(() => {
    if (canTranslate) void handleTranslate();
  }, activeFeature === "shifter");

  const statusMessage = loading
    ? "Groq is shifting at top speed..."
    : !inputCode.trim()
      ? "Paste your input, choose a mode, then shift."
      : hasTranslated
        ? "Translation complete"
        : "Ready to shift";
  const visibleOutput = loading ? streamedOutput : outputCode;

  const resetWorkspace = () => {
    if (!window.confirm("Clear all saved CodeShifter inputs and generated results from this browser?")) {
        return;
    }
    try {
        clearSavedWorkspace();
        toast.success("Saved workspace history cleared.");
    } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not clear saved workspace history.");
    }
  };

  const selectMobileFeature = (feature: Feature) => {
    setActiveFeature(feature);
    requestAnimationFrame(() => {
      document.getElementById("workspace")?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.22),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom,hsl(var(--foreground)/0.08),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] [background-size:32px_32px]" />

      <Header />

      <div
        className={`fixed inset-0 z-[60] flex items-center justify-center bg-background/90 backdrop-blur-xl transition-opacity duration-700 ${
          showSplash ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!showSplash}
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <LogoMark className="h-16 w-16 animate-float shadow-lg shadow-black/20" />
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              CodeShifter
            </p>
            <p className="text-base font-semibold text-foreground">
              Groq-powered code translation
            </p>
          </div>
        </div>
      </div>

      <main id="workspace" className="relative mx-auto flex w-full max-w-6xl flex-1 scroll-mt-20 flex-col gap-6 px-4 pb-28 pt-10 sm:px-6 sm:pb-12 lg:px-8">
        <section className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/80 p-6 shadow-2xl shadow-black/20 backdrop-blur-xl">
          <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-primary/15 blur-3xl" />
          <div className="absolute -left-20 bottom-[-6rem] h-60 w-60 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-col gap-6">
            <Badge variant="outline" className="w-fit border-primary/40 text-primary">
              <LuSparkles size={12} />
              Groq-powered translation
            </Badge>

            <div className="space-y-3">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                Shift code across languages in seconds.
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
                Choose a model, translate instantly, and keep your flow. Built for
                speed, accuracy, and the moments you need clean code on demand.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border/60 bg-background/70 p-4">
                <LuGauge size={18} className="text-primary" />
                <p className="mt-3 text-sm font-semibold">Instant output</p>
                <p className="text-xs text-muted-foreground">
                  Groq delivers results at lightning speed for tight deadlines.
                </p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-background/70 p-4">
                <LuWorkflow size={18} className="text-primary" />
                <p className="mt-3 text-sm font-semibold">40+ languages</p>
                <p className="text-xs text-muted-foreground">
                  Shift between mainstream stacks and specialist ecosystems.
                </p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-background/70 p-4">
                <LuShieldCheck size={18} className="text-primary" />
                <p className="mt-3 text-sm font-semibold">Clean handoff</p>
                <p className="text-xs text-muted-foreground">
                  Copy-ready output, automatically placed on your clipboard.
                </p>
              </div>
            </div>
          </div>
        </section>

        <Card className="relative overflow-hidden border-border/60 bg-card/80 p-3 backdrop-blur">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(var(--primary)/0.12),transparent_45%)]" />
          <div className="relative flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="hidden w-full grid-cols-5 gap-1 rounded-2xl border border-border/60 bg-muted/50 p-1.5 sm:grid xl:max-w-4xl" role="tablist" aria-label="CodeShifter features">
              {features.map(({ id, label, description, icon: Icon }, index) => <button
                key={id}
                ref={(element) => { if (element) featureTabs.current[index] = element; }}
                type="button"
                role="tab"
                tabIndex={activeFeature === id ? 0 : -1}
                aria-selected={activeFeature === id}
                aria-keyshortcuts={`Alt+${index + 1}`}
                title={`${label} (Alt+${index + 1})`}
                onClick={() => setActiveFeature(id)}
                onKeyDown={(event) => {
                  let nextIndex = index;
                  if (event.key === "ArrowRight") nextIndex = (index + 1) % features.length;
                  else if (event.key === "ArrowLeft") nextIndex = (index - 1 + features.length) % features.length;
                  else if (event.key === "Home") nextIndex = 0;
                  else if (event.key === "End") nextIndex = features.length - 1;
                  else return;
                  event.preventDefault();
                  setActiveFeature(features[nextIndex].id);
                  featureTabs.current[nextIndex]?.focus();
                }}
                className={cn("group flex min-h-15 items-center gap-2 rounded-xl px-2.5 py-2 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", activeFeature === id ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 ring-1 ring-primary/70" : "text-muted-foreground hover:bg-background/80 hover:text-foreground")}>
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border", activeFeature === id ? "border-primary-foreground/25 bg-primary-foreground/10" : "border-border/60 bg-background/50 group-hover:border-primary/30")}><Icon size={16} /></span>
                <span className="min-w-0"><span className="block truncate text-xs font-semibold sm:text-sm">{label}</span><span className={cn("hidden truncate text-[10px] sm:block", activeFeature === id ? "text-primary-foreground/75" : "text-muted-foreground")}>{description}</span></span>
              </button>)}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1 sm:min-w-[220px] xl:w-60 xl:flex-none"><ModelSelect model={model} onChange={setModel} /></div>
              <WorkspaceHistory onOpenFeature={setActiveFeature} />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={resetWorkspace}
                aria-label="Clear saved workspace history"
                title="Clear saved workspace history"
                className="mb-0.5 shrink-0 rounded-md border-border/60 text-muted-foreground hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
              >
                <LuTrash2 size={15} />
              </Button>
            </div>
          </div>
        </Card>

        {activeFeature === "shifter" && <>
        <Card className="relative overflow-hidden border-border/60 bg-card/80 p-4 backdrop-blur">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.12),transparent_55%)]" />
          <div className="relative flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-border/60 bg-background/70 text-foreground">
                  1
                </span>
                Configure
                <span className="hidden h-px w-8 bg-border/60 sm:block" />
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-border/60 bg-background/70 text-foreground">
                  2
                </span>
                Insert
                <span className="hidden h-px w-8 bg-border/60 sm:block" />
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-border/60 bg-background/70 text-foreground">
                  3
                </span>
                Shift
              </div>
              <span className="text-xs text-muted-foreground">
                Tune the mode and model before you paste.
              </span>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Mode
                </span>
                <div className="inline-flex items-center gap-1 rounded-xl border border-border/60 bg-muted/50 p-1">
                  <button
                    type="button"
                    onClick={() => switchMode("natural")}
                    aria-pressed={mode === "natural"}
                    className={cn(
                      "inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition",
                      mode === "natural"
                        ? "bg-primary text-primary-foreground shadow-md shadow-primary/30 ring-1 ring-primary/60"
                        : "text-muted-foreground hover:bg-background/70 hover:text-foreground",
                    )}
                  >
                    <LuSparkles size={14} />
                    Natural
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("code")}
                    aria-pressed={mode === "code"}
                    className={cn(
                      "inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition",
                      mode === "code"
                        ? "bg-primary text-primary-foreground shadow-md shadow-primary/30 ring-1 ring-primary/60"
                        : "text-muted-foreground hover:bg-background/70 hover:text-foreground",
                    )}
                  >
                    <LuBinary size={14} />
                    Programming
                  </button>
                </div>
              </div>
              <p className="max-w-sm text-xs text-muted-foreground">Choose how you want to start, then enter code first and review the shifted code second.</p>
            </div>
          </div>
        </Card>

        <section className="relative grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="relative">
            <CardHeader className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle>Code Entry</CardTitle>
                <CardDescription>
                  Paste code or describe what you need.
                </CardDescription>
              </div>
              <div className="min-w-[210px]">
                <LanguageSelect
                  label="Input"
                  language={inputLanguage}
                  disabled={mode === "natural"}
                  onChange={(value) => {
                    setInputLanguage(value);
                    setHasTranslated(false);
                    setDidCopy(false);
                    setInputCode("");
                    setOutputCode("");
                  }}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {inputLanguage === "Natural Language" ? (
                <TextBlock
                  text={inputCode}
                  editable={!loading}
                  onChange={(value) => {
                    setInputCode(value);
                    setHasTranslated(false);
                  }}
                />
              ) : (
                <CodeBlock
                  code={inputCode}
                  language={inputLanguage}
                  editable={!loading}
                  onChange={(value) => {
                    setInputCode(value);
                    setHasTranslated(false);
                  }}
                />
              )}
            </CardContent>
          </Card>

          <div className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 lg:block">
            <button
              type="button"
              onClick={handleTranslate}
              disabled={!canTranslate}
              aria-label="Shift code"
              title="Shift code"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border/60 bg-background/80 text-primary shadow-lg shadow-black/20 transition hover:border-primary/70 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? <LuLoader2 size={16} className="animate-spin" /> : <LuArrowRight size={16} />}
            </button>
          </div>

          <Card className="relative">
            <CardHeader className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2">
                  Shifted Code
                  {hasTranslated && didCopy && (
                    <Badge className="px-2 py-0 text-[10px] uppercase tracking-wide">
                      Copied
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  Review and drop into your workflow.
                </CardDescription>
              </div>
              <div className="min-w-[210px]">
                <LanguageSelect
                  label="Output"
                  language={outputLanguage}
                  onChange={(value) => {
                    setOutputLanguage(value);
                    setHasTranslated(false);
                    setDidCopy(false);
                    setOutputCode("");
                  }}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {outputLanguage === "Natural Language" ? (
                <TextBlock text={visibleOutput} />
              ) : (
                <CodeBlock code={visibleOutput} language={outputLanguage} showValidation={!loading} />
              )}
            </CardContent>
          </Card>
        </section>

        <Card className="relative overflow-hidden border-border/60 bg-card/80 p-4 backdrop-blur">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.18),transparent_55%)]" />
          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border/60 bg-background/70 text-primary">
                <LuZap size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold">Shift</p>
                <p className="text-xs text-muted-foreground">
                  Send the request and copy the output instantly.
                </p>
                <PrivacyNotice className="mt-2 max-w-md" />
              </div>
            </div>

            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    loading ? "bg-primary animate-pulse" : "bg-primary/70",
                  )}
                />
                {statusMessage}
              </div>
              <div className="relative flex items-center gap-2">
                <div className="pointer-events-none absolute -inset-2 rounded-2xl bg-primary/20 blur-xl" />
                <Button
                  onClick={handleTranslate}
                  disabled={!canTranslate}
                  aria-keyshortcuts="Control+Enter Meta+Enter"
                  title="Shift code (Ctrl/Cmd+Enter)"
                  size="lg"
                  className="relative min-w-[200px] rounded-xl bg-primary text-base text-primary-foreground shadow-lg shadow-primary/30 ring-1 ring-primary/60 hover:shadow-primary/40"
                >
                  {loading ? (
                    <>
                      <LuLoader2 size={16} className="animate-spin" />
                      Shifting...
                    </>
                  ) : (
                    <>
                      <LuZap size={16} />
                      Shift Code
                    </>
                  )}
                </Button>
                {loading && (
                  <Button type="button" variant="outline" onClick={() => translationRequest.current?.abort()}>
                    Cancel
                  </Button>
                )}
                {!loading && translationError && (
                  <Button type="button" variant="outline" onClick={handleTranslate}>
                    Retry
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-1 text-primary">
              <LuCloudLightning size={12} />
              {mode === "natural" ? "Natural to code" : "Code to code"}
            </span>
            <span className="flex items-center gap-1">
              <LuGauge size={12} />
              {model === "openai/gpt-oss-120b" ? "Max quality" : "Balanced speed"}
            </span>
          </div>
        </Card>

        </>}

        {activeFeature === "explain" && <CodeExplainer
          model={model}
          input={{ code: inputCode, language: inputLanguage }}
          output={{ code: hasTranslated ? outputCode : "", language: outputLanguage }}
        />}
        {activeFeature === "optimizer" && <CodeOptimizer
          model={model}
          onUseOptimized={(language, code) => {
            setMode("code");
            setInputLanguage(language);
            setInputCode(code);
            setOutputCode("");
            setHasTranslated(false);
            setDidCopy(false);
            setActiveFeature("shifter");
            toast.success("Optimized code loaded into Code Shifter.");
          }}
        />}
        {activeFeature === "snippets" && <SnippetGenerator
          model={model}
          onUseSnippet={(language, code) => {
            setMode("code");
            setInputLanguage(language);
            setInputCode(code);
            setOutputCode("");
            setHasTranslated(false);
            setDidCopy(false);
            setActiveFeature("shifter");
            toast.success("Snippet loaded into Code Shifter.");
          }}
        />}
        {activeFeature === "projects" && <ProjectStarter model={model} onUseProjectFile={(language, code) => {
          setMode("code");
          setInputLanguage(language);
          setInputCode(code);
          setOutputCode("");
          setHasTranslated(false);
          setDidCopy(false);
          setActiveFeature("shifter");
          toast.success("Project file loaded into Code Shifter.");
        }} />}
      </main>

      <nav
        aria-label="Mobile CodeShifter features"
        className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 gap-1 rounded-2xl border border-border/70 bg-background/90 p-1.5 shadow-2xl shadow-black/30 backdrop-blur-xl sm:hidden"
      >
        {features.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => selectMobileFeature(id)}
            aria-current={activeFeature === id ? "page" : undefined}
            aria-label={label}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[9px] font-medium transition",
              activeFeature === id
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon size={17} />
            <span className="max-w-full truncate">
              {id === "snippets" ? "Snippets" : id === "projects" ? "Projects" : label.replace("Code ", "")}
            </span>
          </button>
        ))}
      </nav>

      <Footer />
      <ThemedToaster />
    </div>
  );
}

