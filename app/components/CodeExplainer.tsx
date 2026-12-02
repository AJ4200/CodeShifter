"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { GroqModel } from "../types/types";
import type { ConversationMessage } from "../types/workbench";
import { requestWorkbench } from "./Workbench";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

interface RecognitionResultEvent extends Event {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface RecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
};

interface Source {
  code: string;
  language: string;
}

export function CodeExplainer({
  input,
  output,
  model,
}: {
  input: Source;
  output: Source;
  model: GroqModel;
}) {
  const [sourceChoice, setSourceChoice] = useState<"input" | "output">("input");
  const [source, setSource] = useState<Source | null>(null);
  const [initialAnswer, setInitialAnswer] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [speaking, setSpeaking] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [microphoneSupported, setMicrophoneSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognition = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    setSpeechSupported("speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
    setMicrophoneSupported(Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition));
    return () => {
      if (recognition.current) {
        recognition.current.onend = null;
        recognition.current.onerror = null;
        recognition.current.onresult = null;
        recognition.current.abort();
      }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  function speak(text: string) {
    if (!speaking || !speechSupported) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onerror = (event) => {
      if (event.error !== "interrupted" && event.error !== "canceled") {
        toast.error("Voice playback failed. You can read the answer below.");
      }
    };
    window.speechSynthesis.speak(utterance);
  }

  function toggleMicrophone() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const speechWindow = window as SpeechWindow;
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error("Voice input is not supported in this browser. Type your question instead.");
      return;
    }
    if (speechSupported) window.speechSynthesis.cancel();
    const instance = new SpeechRecognition();
    instance.lang = "en-US";
    instance.interimResults = false;
    instance.onresult = (event) => {
      const transcript = Array.from(event.results, (result) => result[0]?.transcript || "").join(" ").trim();
      if (transcript) setQuestion((previous) => previous ? `${previous} ${transcript}` : transcript);
    };
    instance.onerror = (event) => toast.error(`Voice input failed (${event.error}). You can type your question instead.`);
    instance.onend = () => {
      setListening(false);
      recognition.current = null;
    };
    recognition.current = instance;
    try {
      instance.start();
      setListening(true);
    } catch {
      recognition.current = null;
      toast.error("Could not start the microphone. Check browser permissions.");
    }
  }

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
    const nextMessages: ConversationMessage[] = initial
      ? []
      : [...messages, { role: "user", content: question.trim() }];
    setPending(true);
    if (listening) recognition.current?.stop();
    try {
      const result = await requestWorkbench({
        action: "explain",
        model,
        language: selected.language,
        code: selected.code,
        initialAnswer: initial ? "" : initialAnswer,
        messages: nextMessages,
      });
      if (initial) {
        setSource({ ...selected });
        setInitialAnswer(result.text);
        setMessages([]);
      } else {
        setMessages([...nextMessages, { role: "assistant", content: result.text }]);
        setQuestion("");
      }
      speak(result.text);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setPending(false);
    }
  }

  function reset() {
    recognition.current?.abort();
    if (speechSupported) window.speechSynthesis.cancel();
    setSource(null);
    setInitialAnswer("");
    setMessages([]);
    setQuestion("");
  }

  return (
    <Card id="explainer" className="border-border/60 bg-card/80">
      <CardHeader className="space-y-2">
        <CardTitle>Voice-first code explainer</CardTitle>
        <CardDescription>
          Hear an explanation, then ask follow-up questions by voice or text. Your conversation uses a snapshot of the selected code.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-xs">
            <span className="block">Code to explain</span>
            <select className="rounded-md border border-input bg-background px-3 py-2 text-sm" value={sourceChoice} disabled={pending || source !== null} onChange={(event) => setSourceChoice(event.target.value as "input" | "output")}>
              <option value="input">Original input</option>
              <option value="output">Shifted output</option>
            </select>
          </label>
          {source ? (
            <Button type="button" variant="outline" disabled={pending} onClick={reset}>New explanation</Button>
          ) : (
            <Button type="button" disabled={pending} onClick={() => ask(true)}>
              {pending ? "Explaining..." : "Explain code"}
            </Button>
          )}
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={speaking && speechSupported} disabled={!speechSupported} onChange={(event) => {
              setSpeaking(event.target.checked);
              if (!event.target.checked) window.speechSynthesis.cancel();
            }} />
            Read answers aloud
          </label>
          {speechSupported && <Button type="button" size="sm" variant="ghost" onClick={() => window.speechSynthesis.cancel()}>Stop audio</Button>}
        </div>
        {!speechSupported && <p className="text-xs text-muted-foreground">Voice playback is unavailable in this browser; answers will appear as text.</p>}
        {source && (
          <>
            <div className="space-y-3 rounded-xl border border-border/60 bg-background/70 p-4 text-sm" aria-live="polite">
              <p className="text-xs text-muted-foreground">Explaining {source.language} {sourceChoice === "input" ? "input" : "output"}</p>
              <div><p className="font-semibold">Explanation</p><p className="whitespace-pre-wrap">{initialAnswer}</p></div>
              {messages.map((message, index) => (
                <div key={index}>
                  <p className="font-semibold">{message.role === "user" ? "You" : "CodeShifter"}</p>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
              ))}
            </div>
            <label className="block space-y-1 text-xs">
              <span>Follow-up question</span>
              <textarea className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" maxLength={4000} value={question} disabled={pending || messages.length >= 20} onChange={(event) => setQuestion(event.target.value)} />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" disabled={pending || !microphoneSupported || messages.length >= 20} onClick={toggleMicrophone}>
                {listening ? "Stop listening" : "Ask by voice"}
              </Button>
              <Button type="button" disabled={pending || listening || !question.trim() || messages.length >= 20} onClick={() => ask(false)}>
                {pending ? "Thinking..." : "Send question"}
              </Button>
              {!microphoneSupported && <span className="text-xs text-muted-foreground">Voice input unavailable; type your question instead.</span>}
              {messages.length >= 20 && <span className="text-xs text-muted-foreground">Conversation limit reached. Start a new explanation to continue.</span>}
            </div>
            <p className="text-xs text-muted-foreground">Voice recognition may use your browser provider&apos;s services. Questions are sent only when you select Send question.</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
