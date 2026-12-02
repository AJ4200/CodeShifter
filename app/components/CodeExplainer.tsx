"use client";

import { useState } from "react";
import { LuLoader2, LuMessageSquare, LuRefreshCw } from "react-icons/lu";
import { toast } from "sonner";
import type { GroqModel } from "../types/types";
import type { ConversationMessage } from "../types/workbench";
import { requestWorkbench } from "./Workbench";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

interface Source {
  code: string;
  language: string;
}

export function CodeExplainer({ input, output, model }: { input: Source; output: Source; model: GroqModel }) {
  const [sourceChoice, setSourceChoice] = useState<"input" | "output">("input");
  const [source, setSource] = useState<Source | null>(null);
  const [initialAnswer, setInitialAnswer] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);

  async function ask(initial: boolean) {
    const selected = initial ? (sourceChoice === "input" ? input : output) : source;
    if (!selected || !selected.code.trim() || selected.language === "Natural Language") {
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
    try {
      const result = await requestWorkbench({ action: "explain", model, language: selected.language, code: selected.code, initialAnswer: initial ? "" : initialAnswer, messages: nextMessages });
      if (initial) {
        setSource({ ...selected });
        setInitialAnswer(result.text);
        setMessages([]);
        toast.success("Explanation ready.");
      } else {
        setMessages([...nextMessages, { role: "assistant", content: result.text }]);
        setQuestion("");
        toast.success("Answer ready.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setSource(null);
    setInitialAnswer("");
    setMessages([]);
    setQuestion("");
  }

  return (
    <Card id="explainer" className="relative overflow-hidden border-sky-400/20 bg-card/85 shadow-xl shadow-sky-950/20 backdrop-blur">
      <div className="pointer-events-none absolute -left-16 top-0 h-48 w-48 rounded-full bg-sky-400/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-36 w-36 rounded-full bg-blue-500/10 blur-3xl" />
      <CardHeader className="relative space-y-2">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-400/10 text-sky-400 shadow-lg shadow-sky-500/10"><LuMessageSquare size={18} /></span><div><CardTitle>Code Explain</CardTitle><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-400/80">Insight workspace</p></div></div>
        <CardDescription>Get a clear explanation of your original input or latest shifted code, then continue with text follow-up questions.</CardDescription>
      </CardHeader>
      <CardContent className="relative space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-xs">
            <span className="block">Code to explain</span>
            <select className="rounded-xl border border-input bg-background/95 px-3 py-2 text-sm shadow-inner shadow-black/10 transition focus:border-primary/70 focus:outline-none focus:ring-1 focus:ring-primary/30" value={sourceChoice} disabled={pending || source !== null} onChange={(event) => setSourceChoice(event.target.value as "input" | "output")}>
              <option value="input">Code Shifter input</option>
              <option value="output">Code Shifter output</option>
            </select>
          </label>
          {source ? <Button type="button" variant="outline" className="rounded-xl" disabled={pending} onClick={reset}><LuRefreshCw /> New explanation</Button> : <Button type="button" className="min-w-40 rounded-xl shadow-md shadow-primary/20" disabled={pending} onClick={() => ask(true)}>{pending ? <><LuLoader2 className="animate-spin" /> Explaining...</> : <><LuMessageSquare /> Explain code</>}</Button>}
        </div>
        {source && <>
          <div className="space-y-3 rounded-2xl border border-sky-400/20 bg-sky-500/[0.04] p-4 text-sm shadow-inner shadow-sky-500/5" aria-live="polite">
            <p className="text-xs text-muted-foreground">Explaining {source.language} from {sourceChoice === "input" ? "Code Shifter input" : "Code Shifter output"}</p>
            <div><p className="font-semibold">Explanation</p><p className="whitespace-pre-wrap">{initialAnswer}</p></div>
            {messages.map((message, index) => <div key={index}><p className="font-semibold">{message.role === "user" ? "You" : "CodeShifter"}</p><p className="whitespace-pre-wrap">{message.content}</p></div>)}
          </div>
          <label className="block space-y-1 text-xs"><span>Follow-up question</span><textarea className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" maxLength={4000} value={question} disabled={pending || messages.length >= 20} onChange={(event) => setQuestion(event.target.value)} /></label>
          <div className="flex flex-wrap items-center gap-2"><Button type="button" className="rounded-xl" disabled={pending || !question.trim() || messages.length >= 20} onClick={() => ask(false)}>{pending ? <><LuLoader2 className="animate-spin" /> Thinking...</> : <><LuMessageSquare /> Send question</>}</Button>{messages.length >= 20 && <span className="text-xs text-muted-foreground">Conversation limit reached. Start a new explanation to continue.</span>}</div>
        </>}
      </CardContent>
    </Card>
  );
}
