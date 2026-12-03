"use client";

import { useEffect, useRef, useState } from "react";
import { LuLoader2, LuMessageSquare, LuRefreshCw } from "react-icons/lu";
import { toast } from "sonner";
import { codeSyntax } from "../lib/code-syntax";
import { languages } from "../lib/languages";
import { isStoredString, recordWorkspaceHistory, usePersistentState } from "../lib/workspace-history";
import { useActionShortcut } from "../lib/keyboard";
import { detectCodeLanguage, detectLanguageLocally } from "../lib/language-detection";
import type { GroqModel } from "../types/types";
import type { ConversationMessage } from "../types/workbench";
import { requestWorkbenchStream } from "./Workbench";
import { CodeBlock } from "./CodeBlock";
import { LanguageSelect } from "./LanguageSelect";
import { MarkdownContent } from "./MarkdownContent";
import { PrivacyNotice } from "./PrivacyNotice";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

interface Source {
  code: string;
  language: string;
}

const isSource = (value: unknown): value is Source => {
  if (typeof value !== "object" || value === null) return false;
  const source = value as Record<string, unknown>;
  return (
    typeof source.code === "string" &&
    typeof source.language === "string" &&
    languages.some((language) => language === source.language)
  );
};

const isNullableSource = (value: unknown): value is Source | null => value === null || isSource(value);
const isConversation = (value: unknown): value is ConversationMessage[] =>
  Array.isArray(value) &&
  value.every((item) =>
    typeof item === "object" &&
    item !== null &&
    ((item as Record<string, unknown>).role === "user" ||
      (item as Record<string, unknown>).role === "assistant") &&
    typeof (item as Record<string, unknown>).content === "string",
  );
const isSourceChoice = (value: unknown): value is "manual" | "input" | "output" =>
  value === "manual" || value === "input" || value === "output";
const isSavedLanguage = (value: unknown): value is string =>
  value === "" || (typeof value === "string" && languages.some((language) => language === value));

export function CodeExplainer({ input, output, model }: { input: Source; output: Source; model: GroqModel }) {
  const [sourceChoice, setSourceChoice] = usePersistentState<"manual" | "input" | "output">("explainer.source-choice", "manual", isSourceChoice);
  const [manualCode, setManualCode] = usePersistentState("explainer.code", "", isStoredString);
  const [manualLanguage, setManualLanguage] = usePersistentState("explainer.language", "", isSavedLanguage);
  const [detecting, setDetecting] = useState(false);
  const [detectionMessage, setDetectionMessage] = useState("Paste code to detect its language, or select one manually.");
  const detectionRequest = useRef<AbortController | null>(null);
  const explanationRef = useRef<HTMLDivElement | null>(null);
  const [source, setSource] = usePersistentState<Source | null>("explainer.source", null, isNullableSource);
  const [initialAnswer, setInitialAnswer] = usePersistentState("explainer.answer", "", isStoredString);
  const [messages, setMessages] = usePersistentState<ConversationMessage[]>("explainer.messages", [], isConversation);
  const [question, setQuestion] = usePersistentState("explainer.question", "", isStoredString);
  const [pending, setPending] = useState(false);
  const [streamedAnswer, setStreamedAnswer] = useState("");
  const [requestError, setRequestError] = useState("");
  const retryInitial = useRef<boolean>(true);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => {
    detectionRequest.current?.abort();
    detectionRequest.current = null;
    requestRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!initialAnswer) return;
    const frame = requestAnimationFrame(() => {
      explanationRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialAnswer]);

  function cancelDetection() {
    if (detectionRequest.current) {
      detectionRequest.current.abort();
      setDetectionMessage("Detection cancelled. Detect again or select a language.");
    }
    detectionRequest.current = null;
    setDetecting(false);
  }

  async function detectLanguage(code: string) {
    cancelDetection();
    setManualLanguage("");
    if (!code.trim() || code.length > 12000) {
      setDetectionMessage("Enter code of up to 12,000 characters, then detect or select a language.");
      return;
    }
    const controller = new AbortController();
    detectionRequest.current = controller;
    setDetecting(true);
    setDetectionMessage("Checking language locally...");
    try {
      const localLanguage = detectLanguageLocally(code);
      if (localLanguage && languages.some((language) => language === localLanguage)) {
        setManualLanguage(localLanguage);
        setDetectionMessage(`Detected ${localLanguage} locally; no code was sent for detection.`);
        return;
      }
      setDetectionMessage("Local detection was inconclusive. Asking Groq...");
      const result = await detectCodeLanguage(code, model, controller.signal);
      if (detectionRequest.current !== controller) return;
      if (!result) {
        setDetectionMessage("Language could not be determined. Select it manually.");
      } else if (languages.some((language) => language === result.language)) {
        setManualLanguage(result.language);
        setDetectionMessage(
          `Groq detected ${result.language}. You can change it if needed.`,
        );
      } else {
        throw new Error("Language detection returned an invalid response.");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof Error ? error.message : "Language detection failed.";
      setDetectionMessage(message);
      toast.error(message);
    } finally {
      if (detectionRequest.current === controller) {
        detectionRequest.current = null;
        setDetecting(false);
      }
    }
  }

  async function ask(initial: boolean) {
    const selected = initial
      ? sourceChoice === "manual" ? { code: manualCode, language: manualLanguage } : sourceChoice === "input" ? input : output
      : source;
    if (!selected || !selected.code.trim() || !selected.language || selected.language === "Natural Language") {
      toast.error("Choose non-empty code in a programming language to explain.");
      return;
    }
    if (selected.code.length > 12000) {
      toast.error("Code must be at most 12,000 characters.");
      return;
    }
    if (!initial && (!question.trim() || question.length > 4000)) {
      toast.error("Enter a question of up to 4,000 characters.");
      return;
    }
    const nextMessages: ConversationMessage[] = initial ? [] : [...messages, { role: "user", content: question.trim() }];
    setPending(true);
    setStreamedAnswer("");
    setRequestError("");
    retryInitial.current = initial;
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const streamed = await requestWorkbenchStream(
        { action: "explain", model, language: selected.language, code: selected.code, initialAnswer: initial ? "" : initialAnswer, messages: nextMessages },
        controller.signal,
        setStreamedAnswer,
      );
      if (!streamed.trim()) throw new Error("The model returned an empty explanation.");
      const result = { text: streamed };
      if (initial) {
        setSource({ ...selected });
        setInitialAnswer(result.text);
        setMessages([]);
        try {
          recordWorkspaceHistory({
            feature: "explain",
            title: `${selected.language} explanation`,
            detail: sourceChoice === "manual" ? "Explainer editor" : `Code Shifter ${sourceChoice}`,
            preview: String(result.text).slice(0, 320),
            values: {
              "explainer.source-choice": sourceChoice,
              "explainer.code": manualCode,
              "explainer.language": manualLanguage,
              "explainer.source": selected,
              "explainer.answer": result.text,
              "explainer.messages": [],
              "explainer.question": "",
              "selected-model": model,
            },
          });
        } catch (error) {
          console.error("Could not save explanation history:", error);
          toast.error("Explanation ready, but history could not be saved.");
        }
        toast.success("Explanation ready.");
      } else {
        setMessages([...nextMessages, { role: "assistant", content: result.text }]);
        setQuestion("");
        try {
          recordWorkspaceHistory({
            feature: "explain",
            title: `${selected.language} follow-up`,
            detail: question.trim().slice(0, 80),
            preview: String(result.text).slice(0, 320),
            values: {
              "explainer.source-choice": sourceChoice,
              "explainer.code": manualCode,
              "explainer.language": manualLanguage,
              "explainer.source": selected,
              "explainer.answer": initialAnswer,
              "explainer.messages": [...nextMessages, { role: "assistant", content: result.text }],
              "explainer.question": "",
              "selected-model": model,
            },
          });
        } catch (error) {
          console.error("Could not save follow-up history:", error);
          toast.error("Answer ready, but history could not be saved.");
        }
        toast.success("Answer ready.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        toast.message("Explanation cancelled.");
      } else {
        const message = error instanceof Error ? error.message : "Request failed.";
        setRequestError(message);
        toast.error(message);
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      setPending(false);
    }
  }

  useActionShortcut(() => {
    if (pending) return;
    if (source) {
      if (question.trim()) void ask(false);
    } else {
      void ask(true);
    }
  });

  function reset() {
    setSource(null);
    setInitialAnswer("");
    setMessages([]);
    setQuestion("");
    setStreamedAnswer("");
    setRequestError("");
  }

  return (
    <Card id="explainer" className="relative overflow-hidden border-sky-400/20 bg-card/85 shadow-xl shadow-sky-950/20 backdrop-blur">
      <div className="pointer-events-none absolute -left-16 top-0 h-48 w-48 rounded-full bg-sky-400/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-36 w-36 rounded-full bg-blue-500/10 blur-3xl" />
      <CardHeader className="relative space-y-2">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-400/10 text-sky-400 shadow-lg shadow-sky-500/10"><LuMessageSquare size={18} /></span><div><CardTitle>Code Explain</CardTitle><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-400/80">Insight workspace</p></div></div>
        <CardDescription>Paste or type code here, or use Code Shifter input or output. Then ask follow-up questions.</CardDescription>
      </CardHeader>
      <CardContent className="relative space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-52 space-y-1">
            <Label>Code to explain</Label>
            <Select value={sourceChoice} disabled={pending || source !== null} onValueChange={(value) => {
              if (value === "manual" || value === "input" || value === "output") {
                cancelDetection();
                setSourceChoice(value);
              }
            }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="manual">Explainer editor</SelectItem><SelectItem value="input">Code Shifter input</SelectItem><SelectItem value="output">Code Shifter output</SelectItem></SelectContent></Select>
          </div>
          {source ? <Button type="button" variant="outline" className="rounded-xl border-sky-400/50 bg-transparent text-sky-400 hover:border-sky-400 hover:bg-sky-400/10 hover:text-sky-300" disabled={pending} onClick={reset}><LuRefreshCw /> New explanation</Button> : <Button type="button" aria-keyshortcuts="Control+Enter Meta+Enter" title="Explain code (Ctrl/Cmd+Enter)" className="min-w-40 rounded-xl border border-sky-400/50 bg-transparent text-sky-400 shadow-none hover:border-sky-400 hover:bg-sky-400/10 hover:text-sky-300" disabled={pending || (sourceChoice === "manual" && (detecting || !manualLanguage || !manualCode.trim() || manualCode.length > 12000))} onClick={() => ask(true)}>{pending ? <><LuLoader2 className="animate-spin" /> Explaining...</> : <><LuMessageSquare /> Explain code</>}</Button>}
          {pending && <Button type="button" variant="outline" onClick={() => requestRef.current?.abort()}>Cancel</Button>}
          {!pending && requestError && <Button type="button" variant="outline" onClick={() => ask(retryInitial.current)}>Retry</Button>}
        </div>
        <PrivacyNotice localDetection />
        {!source && pending && streamedAnswer && (
          <div className="rounded-2xl border border-sky-400/20 bg-sky-500/[0.04] p-4 text-sm" aria-live="polite">
            <p className="mb-2 text-xs font-semibold text-sky-400">Streaming explanation...</p>
            <MarkdownContent content={streamedAnswer} />
          </div>
        )}
        {sourceChoice === "manual" && <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-52">
              <LanguageSelect label="Code language" language={manualLanguage} includeNaturalLanguage={false} disabled={pending || source !== null} onChange={(value) => {
                cancelDetection();
                setManualLanguage(value);
                setDetectionMessage("Language selected manually.");
              }} />
            </div>
            {!source && <Button type="button" variant="outline" className="rounded-xl border-sky-400/50 bg-transparent text-sky-400 hover:border-sky-400 hover:bg-sky-400/10 hover:text-sky-300" disabled={pending || detecting || !manualCode.trim() || manualCode.length > 12000} onClick={() => detectLanguage(manualCode)}>
              {detecting ? <><LuLoader2 className="animate-spin" /> Detecting...</> : "Detect language"}
            </Button>}
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">{detectionMessage}</p>
          {manualLanguage && codeSyntax(manualLanguage).length === 0 && <p className="text-xs text-muted-foreground">Syntax highlighting is not available for {manualLanguage}; code is shown as plain text.</p>}
          <CodeBlock code={manualCode} language={manualLanguage} editable={!pending && !source} onChange={(value) => {
            if (detectionRequest.current) {
              cancelDetection();
              setDetectionMessage("Code changed. Detect again or select a language.");
            }
            setManualCode(value);
          }} onPaste={detectLanguage} />
          <p className="text-xs text-muted-foreground">Common languages are detected locally. Uncertain code is sent to Groq; check the result before explaining or select a language manually.</p>
        </div>}
        {source && <>
          <div ref={explanationRef} className="scroll-mt-24 space-y-3 rounded-2xl border border-sky-400/20 bg-sky-500/[0.04] p-4 text-sm shadow-inner shadow-sky-500/5" aria-live="polite">
            <p className="text-xs text-muted-foreground">Explaining {source.language} from {sourceChoice === "manual" ? "explainer editor" : sourceChoice === "input" ? "Code Shifter input" : "Code Shifter output"}</p>
            <div><p className="mb-2 font-semibold text-foreground">Explanation</p><MarkdownContent content={initialAnswer} /></div>
            {messages.map((message, index) => <div key={index}><p className="mb-2 font-semibold text-foreground">{message.role === "user" ? "You" : "CodeShifter"}</p>{message.role === "assistant" ? <MarkdownContent content={message.content} /> : <p className="whitespace-pre-wrap text-muted-foreground">{message.content}</p>}</div>)}
            {pending && streamedAnswer && (
              <div>
                <p className="mb-2 font-semibold text-sky-400">CodeShifter · answering</p>
                <MarkdownContent content={streamedAnswer} />
              </div>
            )}
          </div>
          <div className="block space-y-1"><Label htmlFor="explanation-question">Follow-up question</Label><Textarea id="explanation-question" maxLength={4000} value={question} disabled={pending || messages.length >= 20} onChange={(event) => setQuestion(event.target.value)} /></div>
          <div className="flex flex-wrap items-center gap-2"><Button type="button" aria-keyshortcuts="Control+Enter Meta+Enter" title="Send question (Ctrl/Cmd+Enter)" className="rounded-xl border border-sky-400/50 bg-transparent text-sky-400 shadow-none hover:border-sky-400 hover:bg-sky-400/10 hover:text-sky-300" disabled={pending || !question.trim() || messages.length >= 20} onClick={() => ask(false)}>{pending ? <><LuLoader2 className="animate-spin" /> Thinking...</> : <><LuMessageSquare /> Send question</>}</Button>{messages.length >= 20 && <span className="text-xs text-muted-foreground">Conversation limit reached. Start a new explanation to continue.</span>}</div>
        </>}
      </CardContent>
    </Card>
  );
}
