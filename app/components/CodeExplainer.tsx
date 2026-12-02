"use client";

import { useState } from "react";
import { LuLoader2, LuMessageSquare, LuRefreshCw } from "react-icons/lu";
import { toast } from "sonner";
import type { GroqModel } from "../types/types";
import type { ConversationMessage } from "../types/workbench";
import { requestWorkbench } from "./Workbench";
import { MarkdownContent } from "./MarkdownContent";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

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
          <div className="min-w-52 space-y-1">
            <Label>Code to explain</Label>
            <Select value={sourceChoice} disabled={pending || source !== null} onValueChange={(value) => setSourceChoice(value as "input" | "output")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="input">Code Shifter input</SelectItem><SelectItem value="output">Code Shifter output</SelectItem></SelectContent></Select>
          </div>
          {source ? <Button type="button" variant="outline" className="rounded-xl border-sky-400/30 hover:border-sky-400/60" disabled={pending} onClick={reset}><LuRefreshCw /> New explanation</Button> : <Button type="button" className="min-w-40 rounded-xl border border-sky-400/50 bg-sky-400 text-slate-950 shadow-md shadow-sky-500/20 hover:bg-sky-300" disabled={pending} onClick={() => ask(true)}>{pending ? <><LuLoader2 className="animate-spin" /> Explaining...</> : <><LuMessageSquare /> Explain code</>}</Button>}
        </div>
        {source && <>
          <div className="space-y-3 rounded-2xl border border-sky-400/20 bg-sky-500/[0.04] p-4 text-sm shadow-inner shadow-sky-500/5" aria-live="polite">
            <p className="text-xs text-muted-foreground">Explaining {source.language} from {sourceChoice === "input" ? "Code Shifter input" : "Code Shifter output"}</p>
            <div><p className="mb-2 font-semibold text-foreground">Explanation</p><MarkdownContent content={initialAnswer} /></div>
            {messages.map((message, index) => <div key={index}><p className="mb-2 font-semibold text-foreground">{message.role === "user" ? "You" : "CodeShifter"}</p>{message.role === "assistant" ? <MarkdownContent content={message.content} /> : <p className="whitespace-pre-wrap text-muted-foreground">{message.content}</p>}</div>)}
          </div>
          <div className="block space-y-1"><Label htmlFor="explanation-question">Follow-up question</Label><Textarea id="explanation-question" maxLength={4000} value={question} disabled={pending || messages.length >= 20} onChange={(event) => setQuestion(event.target.value)} /></div>
          <div className="flex flex-wrap items-center gap-2"><Button type="button" className="rounded-xl border border-sky-400/50 bg-sky-400 text-slate-950 shadow-md shadow-sky-500/20 hover:bg-sky-300" disabled={pending || !question.trim() || messages.length >= 20} onClick={() => ask(false)}>{pending ? <><LuLoader2 className="animate-spin" /> Thinking...</> : <><LuMessageSquare /> Send question</>}</Button>{messages.length >= 20 && <span className="text-xs text-muted-foreground">Conversation limit reached. Start a new explanation to continue.</span>}</div>
        </>}
      </CardContent>
    </Card>
  );
}
