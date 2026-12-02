"use client";

import { useState } from "react";
import { toast } from "sonner";
import { languages } from "../lib/languages";
import type { GroqModel } from "../types/types";
import type { ProjectTemplate } from "../types/workbench";
import { CodeBlock } from "./CodeBlock";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

const fieldClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";
const topics = [
  "Hello world",
  "Variables and types",
  "Conditional logic",
  "Loops and iteration",
  "Functions",
  "Working with collections",
  "Error handling",
  "Reading and writing files",
  "Custom task",
];

export async function requestWorkbench(body: object) {
  const response = await fetch("/api/workbench", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error((await response.text()) || "Request failed.");
  return response.json();
}

function downloadFile(path: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = path.split("/").pop() || "file.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Workbench({
  model,
  onUseSnippet,
}: {
  model: GroqModel;
  onUseSnippet: (language: string, code: string) => void;
}) {
  const [language, setLanguage] = useState<string>("JavaScript");
  const [topic, setTopic] = useState(topics[0]);
  const [customTopic, setCustomTopic] = useState("");
  const [project, setProject] = useState("A minimal starter project");
  const [snippet, setSnippet] = useState("");
  const [snippetLanguage, setSnippetLanguage] = useState("");
  const [template, setTemplate] = useState<ProjectTemplate | null>(null);
  const [pending, setPending] = useState<"snippet" | "template" | null>(null);

  async function generate(action: "snippet" | "template") {
    const requestTopic = action === "snippet" ? (topic === "Custom task" ? customTopic : topic) : project;
    if (!requestTopic.trim() || requestTopic.length > 500) {
      toast.error("Enter a description of up to 500 characters.");
      return;
    }
    setPending(action);
    if (action === "snippet") setSnippet("");
    else setTemplate(null);
    try {
      const result = await requestWorkbench({ action, language, topic: requestTopic, model });
      if (action === "snippet") {
        setSnippet(result.text);
        setSnippetLanguage(language);
      } else {
        setTemplate(result.template);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setPending(null);
    }
  }

  return (
    <Card id="workbench" className="border-border/60 bg-card/80">
      <CardHeader className="space-y-2">
        <CardTitle>Snippets &amp; project starters</CardTitle>
        <CardDescription>
          Generate common examples or a starter project for any listed technology using the selected model.
          Review generated code before running it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <label className="block max-w-sm space-y-1 text-xs font-medium">
          <span>Programming language or technology</span>
          <select className={fieldClass} value={language} onChange={(event) => setLanguage(event.target.value)} disabled={pending !== null}>
            {languages.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3">
            <h4 className="text-sm font-semibold">Common code snippets</h4>
            <label className="block space-y-1 text-xs">
              <span>Task</span>
              <select className={fieldClass} value={topic} onChange={(event) => setTopic(event.target.value)}>
                {topics.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            {topic === "Custom task" && (
              <label className="block space-y-1 text-xs">
                <span>Describe the snippet</span>
                <input className={fieldClass} maxLength={500} value={customTopic} onChange={(event) => setCustomTopic(event.target.value)} />
              </label>
            )}
            <Button type="button" disabled={pending !== null} onClick={() => generate("snippet")}>
              {pending === "snippet" ? "Generating..." : "Generate snippet"}
            </Button>
            {snippet && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">{snippetLanguage} snippet</p>
                <CodeBlock code={snippet} />
                <Button type="button" variant="outline" onClick={() => onUseSnippet(snippetLanguage, snippet)}>
                  Use as translation input
                </Button>
              </div>
            )}
          </section>
          <section className="space-y-3">
            <h4 className="text-sm font-semibold">Project templates</h4>
            <label className="block space-y-1 text-xs">
              <span>Describe your starter project</span>
              <textarea className={`${fieldClass} min-h-20`} maxLength={500} value={project} onChange={(event) => setProject(event.target.value)} />
            </label>
            <Button type="button" disabled={pending !== null} onClick={() => generate("template")}>
              {pending === "template" ? "Generating..." : "Generate project"}
            </Button>
            {template && (
              <div className="space-y-3">
                <p className="text-sm">{template.description}</p>
                <div>
                  <h5 className="text-xs font-semibold">Setup and run</h5>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{template.instructions}</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Download each file and place it at the shown relative path. Review files and commands before using them.
                </p>
                {template.files.map((file) => (
                  <details key={file.path} className="rounded-md border border-border/60 p-3">
                    <summary className="cursor-pointer break-all text-sm font-medium">{file.path}</summary>
                    <pre className="my-3 max-h-60 overflow-auto whitespace-pre text-xs">{file.content}</pre>
                    <Button type="button" variant="outline" size="sm" onClick={() => downloadFile(file.path, file.content)}>
                      Download file
                    </Button>
                  </details>
                ))}
              </div>
            )}
          </section>
        </div>
      </CardContent>
    </Card>
  );
}
