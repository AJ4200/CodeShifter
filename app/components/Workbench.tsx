"use client";

import { useEffect, useRef, useState } from "react";
import { LuDownload, LuFileCode2, LuFolderPlus, LuLoader2, LuSparkles } from "react-icons/lu";
import { toast } from "sonner";
import { languages } from "../lib/languages";
import { isStoredString, recordWorkspaceHistory, usePersistentState } from "../lib/workspace-history";
import { postTextStream } from "../lib/text-stream";
import { useActionShortcut } from "../lib/keyboard";
import type { GroqModel } from "../types/types";
import { isProjectTemplate, type ProjectTemplate } from "../types/workbench";
import { CodeBlock } from "./CodeBlock";
import { LanguageSelect } from "./LanguageSelect";
import { PrivacyNotice } from "./PrivacyNotice";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

const topics = ["Hello world", "Variables and types", "Conditional logic", "Loops and iteration", "Functions", "Working with collections", "Error handling", "Reading and writing files", "Custom task"];

export async function requestWorkbench(body: object) {
  const response = await fetch("/api/workbench", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error((await response.text()) || "Request failed.");
  return response.json();
}

export async function requestWorkbenchStream(
  body: object,
  signal: AbortSignal,
  onText: (text: string) => void,
) {
  return postTextStream("/api/workbench", { ...body, stream: true }, signal, onText);
}

function parseStreamedTemplate(text: string): ProjectTemplate {
  const payload: unknown = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  if (!isProjectTemplate(payload)) throw new Error("The streamed project result was invalid. Try again.");
  return payload;
}

function downloadFile(path: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = path.split("/").pop() || "file.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function write16(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function write32(target: Uint8Array, offset: number, value: number) {
  write16(target, offset, value);
  write16(target, offset + 2, value >>> 16);
}

function createProjectZip(files: ProjectTemplate["files"]) {
  const encoder = new TextEncoder();
  const localFiles: Uint8Array[] = [];
  const centralFiles: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

  for (const file of files) {
    const name = encoder.encode(file.path);
    const content = encoder.encode(file.content);
    const checksum = crc32(content);
    const local = new Uint8Array(30 + name.length + content.length);
    write32(local, 0, 0x04034b50);
    write16(local, 4, 20);
    write16(local, 6, 0x0800);
    write16(local, 8, 0);
    write16(local, 10, dosTime);
    write16(local, 12, dosDate);
    write32(local, 14, checksum);
    write32(local, 18, content.length);
    write32(local, 22, content.length);
    write16(local, 26, name.length);
    local.set(name, 30);
    local.set(content, 30 + name.length);
    localFiles.push(local);

    const central = new Uint8Array(46 + name.length);
    write32(central, 0, 0x02014b50);
    write16(central, 4, 20);
    write16(central, 6, 20);
    write16(central, 8, 0x0800);
    write16(central, 10, 0);
    write16(central, 12, dosTime);
    write16(central, 14, dosDate);
    write32(central, 16, checksum);
    write32(central, 20, content.length);
    write32(central, 24, content.length);
    write16(central, 28, name.length);
    write32(central, 42, offset);
    central.set(name, 46);
    centralFiles.push(central);
    offset += local.length;
  }

  const centralSize = centralFiles.reduce((total, file) => total + file.length, 0);
  const end = new Uint8Array(22);
  write32(end, 0, 0x06054b50);
  write16(end, 8, files.length);
  write16(end, 10, files.length);
  write32(end, 12, centralSize);
  write32(end, 16, offset);
  return new Blob([...localFiles, ...centralFiles, end].map((part) => part.buffer as ArrayBuffer), { type: "application/zip" });
}

export function SnippetGenerator({ model, onUseSnippet }: { model: GroqModel; onUseSnippet: (language: string, code: string) => void }) {
  const [language, setLanguage] = usePersistentState(
    "snippets.language",
    "JavaScript",
    (value): value is string => typeof value === "string" && languages.some((item) => item === value),
  );
  const [topic, setTopic] = usePersistentState(
    "snippets.topic",
    topics[0],
    (value): value is string => typeof value === "string" && topics.includes(value),
  );
  const [customTopic, setCustomTopic] = usePersistentState("snippets.custom-topic", "", isStoredString);
  const [snippet, setSnippet] = usePersistentState("snippets.result", "", isStoredString);
  const [snippetPreview, setSnippetPreview] = useState("");
  const [generationError, setGenerationError] = useState("");
  const [pending, setPending] = useState(false);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  async function generate() {
    const requestTopic = topic === "Custom task" ? customTopic : topic;
    if (!requestTopic.trim() || requestTopic.length > 500) return toast.error("Enter a description of up to 500 characters.");
    setPending(true);
    setSnippet("");
    setSnippetPreview("");
    setGenerationError("");
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const streamed = await requestWorkbenchStream(
        { action: "snippet", language, topic: requestTopic, model },
        controller.signal,
        setSnippetPreview,
      );
      const generatedSnippet = streamed.replace(/^```[^\n]*\n/, "").replace(/\n```$/, "").trim();
      if (!generatedSnippet) throw new Error("The model returned an empty snippet.");
      setSnippet(generatedSnippet);
      try {
        recordWorkspaceHistory({
          feature: "snippets",
          title: `${language} snippet`,
          detail: requestTopic.slice(0, 100),
          preview: generatedSnippet.slice(0, 320),
          values: {
            "snippets.language": language,
            "snippets.topic": topic,
            "snippets.custom-topic": customTopic,
            "snippets.result": generatedSnippet,
            "selected-model": model,
          },
        });
      } catch (error) {
        console.error("Could not save snippet history:", error);
        toast.error("Snippet ready, but history could not be saved.");
      }
      toast.success("Snippet generated.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        toast.message("Snippet generation cancelled.");
      } else {
        const message = error instanceof Error ? error.message : "Request failed.";
        setGenerationError(message);
        toast.error(message);
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      setPending(false);
    }
  }

  useActionShortcut(() => {
    if (!pending) void generate();
  });

  return <Card id="snippets" className="relative overflow-hidden border-emerald-400/20 bg-card/85 shadow-xl shadow-emerald-950/20 backdrop-blur">
    <div className="pointer-events-none absolute -right-16 top-0 h-52 w-52 rounded-full bg-emerald-400/15 blur-3xl" />
    <div className="pointer-events-none absolute bottom-[-5rem] left-12 h-40 w-40 rounded-full bg-teal-400/10 blur-3xl" />
    <CardHeader className="relative space-y-2"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-400 shadow-lg shadow-emerald-500/10"><LuFileCode2 size={18} /></span><div><CardTitle>Common Snippet Generator</CardTitle><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400/80">Quick-build workspace</p></div></div><CardDescription>Generate a focused, idiomatic example, then send it directly to Code Shifter.</CardDescription></CardHeader>
    <CardContent className="relative space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <LanguageSelect label="Programming language or technology" language={language} disabled={pending} includeNaturalLanguage={false} onChange={setLanguage} />
        <div className="space-y-1"><Label>Common task</Label><Select value={topic} disabled={pending} onValueChange={setTopic}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{topics.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></div>
      </div>
      {topic === "Custom task" && <div className="block max-w-2xl space-y-1"><Label htmlFor="snippet-task">Describe the snippet</Label><Input id="snippet-task" maxLength={500} value={customTopic} disabled={pending} onChange={(event) => setCustomTopic(event.target.value)} /></div>}
      <PrivacyNotice />
      <Button type="button" aria-keyshortcuts="Control+Enter Meta+Enter" title="Generate snippet (Ctrl/Cmd+Enter)" disabled={pending} onClick={generate} className="min-w-44 rounded-xl border border-emerald-400/50 bg-transparent text-emerald-400 shadow-none hover:border-emerald-400 hover:bg-emerald-400/10 hover:text-emerald-300">
        {pending ? <><LuLoader2 className="animate-spin" /> Generating snippet...</> : <><LuSparkles /> Generate snippet</>}
      </Button>
      {pending && <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">Streaming snippet...</span><Button type="button" variant="outline" size="sm" onClick={() => requestRef.current?.abort()}>Cancel</Button></div>}
      {!pending && generationError && <Button type="button" variant="outline" onClick={generate}>Retry</Button>}
      {(snippetPreview || snippet) && <div className="space-y-3 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.04] p-3 sm:p-4"><p className="text-xs font-medium text-emerald-400">{language} snippet {pending ? "streaming" : "ready"}</p><CodeBlock code={snippet || snippetPreview} language={language} showValidation={!pending} />{snippet && <Button type="button" variant="outline" className="rounded-xl border-emerald-400/50 bg-transparent text-emerald-400 hover:border-emerald-400 hover:bg-emerald-400/10 hover:text-emerald-300" onClick={() => onUseSnippet(language, snippet)}>Use in Code Shifter</Button>}</div>}
    </CardContent>
  </Card>;
}

export function ProjectStarter({ model, onUseProjectFile }: { model: GroqModel; onUseProjectFile: (language: string, code: string) => void }) {
  const [language, setLanguage] = usePersistentState(
    "projects.language",
    "JavaScript",
    (value): value is string => typeof value === "string" && languages.some((item) => item === value),
  );
  const [project, setProject] = usePersistentState("projects.description", "A minimal starter project", isStoredString);
  const [template, setTemplate] = usePersistentState<ProjectTemplate | null>(
    "projects.result",
    null,
    (value): value is ProjectTemplate | null => value === null || isProjectTemplate(value),
  );
  const [streamedProject, setStreamedProject] = useState("");
  const [generationError, setGenerationError] = useState("");
  const [pending, setPending] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  async function generate() {
    if (!project.trim() || project.length > 500) return toast.error("Enter a description of up to 500 characters.");
    setPending(true);
    setTemplate(null);
    setStreamedProject("");
    setGenerationError("");
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const streamed = await requestWorkbenchStream(
        { action: "template", language, topic: project, model },
        controller.signal,
        setStreamedProject,
      );
      const generatedTemplate = parseStreamedTemplate(streamed);
      setTemplate(generatedTemplate);
      try {
        recordWorkspaceHistory({
          feature: "projects",
          title: `${language} project starter`,
          detail: `${generatedTemplate.files.length} files · ${project}`.slice(0, 100),
          preview: generatedTemplate.description.slice(0, 320),
          values: {
            "projects.language": language,
            "projects.description": project,
            "projects.result": generatedTemplate,
            "selected-model": model,
          },
        });
      } catch (error) {
        console.error("Could not save project history:", error);
        toast.error("Project ready, but history could not be saved.");
      }
      toast.success("Project starter generated.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        toast.message("Project generation cancelled.");
      } else {
        const message = error instanceof Error ? error.message : "Request failed.";
        setGenerationError(message);
        toast.error(message);
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      setPending(false);
    }
  }

  useActionShortcut(() => {
    if (!pending) void generate();
  });

  async function downloadAll() {
    if (!template) return;
    setDownloading(true);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const url = URL.createObjectURL(createProjectZip(template.files));
      const link = document.createElement("a");
      link.href = url;
      link.download = "codeshifter-project.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Project ZIP downloaded.");
    } catch {
      toast.error("Could not create the project ZIP.");
    } finally {
      setDownloading(false);
    }
  }

  return <Card id="projects" className="relative overflow-hidden border-violet-400/20 bg-card/85 shadow-xl shadow-violet-950/20 backdrop-blur">
    <div className="pointer-events-none absolute -left-20 top-8 h-56 w-56 rounded-full bg-violet-400/15 blur-3xl" />
    <div className="pointer-events-none absolute bottom-0 right-8 h-32 w-32 rounded-full bg-fuchsia-400/10 blur-3xl" />
    <CardHeader className="relative space-y-2"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-400/10 text-violet-400 shadow-lg shadow-violet-500/10"><LuFolderPlus size={18} /></span><div><CardTitle>Project Starter</CardTitle><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-400/80">Foundation workspace</p></div></div><CardDescription>Generate a small project foundation and move any generated file into Code Shifter when you want to adapt it.</CardDescription></CardHeader>
    <CardContent className="relative space-y-4">
      <div className="max-w-sm"><LanguageSelect label="Programming language or technology" language={language} disabled={pending} includeNaturalLanguage={false} onChange={setLanguage} /></div>
      <div className="block max-w-2xl space-y-1"><Label htmlFor="project-description">Describe your starter project</Label><Textarea id="project-description" className="min-h-24" maxLength={500} value={project} disabled={pending} onChange={(event) => setProject(event.target.value)} /></div>
      <PrivacyNotice />
      <Button type="button" aria-keyshortcuts="Control+Enter Meta+Enter" title="Generate project (Ctrl/Cmd+Enter)" disabled={pending} onClick={generate} className="min-w-44 rounded-xl border border-violet-400/50 bg-transparent text-violet-400 shadow-none hover:border-violet-400 hover:bg-violet-400/10 hover:text-violet-300">
        {pending ? <><LuLoader2 className="animate-spin" /> Building project...</> : <><LuSparkles /> Generate project</>}
      </Button>
      {pending && <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">Building project response... {streamedProject.length.toLocaleString()} characters</span><Button type="button" variant="outline" size="sm" onClick={() => requestRef.current?.abort()}>Cancel</Button></div>}
      {!pending && generationError && <Button type="button" variant="outline" onClick={generate}>Retry</Button>}
      {template && <div className="space-y-3 rounded-2xl border border-violet-400/20 bg-violet-500/[0.04] p-3 sm:p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><p className="text-sm">{template.description}</p><Button type="button" variant="outline" className="shrink-0 rounded-xl border-violet-400/50 bg-transparent text-violet-400 hover:border-violet-400 hover:bg-violet-400/10 hover:text-violet-300" disabled={downloading} onClick={downloadAll}>{downloading ? <><LuLoader2 className="animate-spin" /> Creating ZIP...</> : <><LuDownload /> Download all as ZIP</>}</Button></div><div><h3 className="text-xs font-semibold">Setup and run</h3><p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{template.instructions}</p></div><p className="text-xs text-muted-foreground">Review all generated code and commands before using them.</p>{template.files.map((file) => <details key={file.path} className="rounded-xl border border-border/60 bg-card/40 p-3 transition hover:border-violet-400/30"><summary className="cursor-pointer break-all text-sm font-medium">{file.path}</summary><pre className="my-3 max-h-60 overflow-auto whitespace-pre text-xs">{file.content}</pre><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="rounded-lg border-violet-400/50 bg-transparent text-violet-400 hover:border-violet-400 hover:bg-violet-400/10 hover:text-violet-300" onClick={() => downloadFile(file.path, file.content)}><LuDownload /> Download file</Button><Button type="button" variant="outline" size="sm" className="border-violet-400/50 bg-transparent text-violet-400 hover:border-violet-400 hover:bg-violet-400/10 hover:text-violet-300" onClick={() => onUseProjectFile(language, file.content)}>Use in Code Shifter</Button></div></details>)}</div>}
    </CardContent>
  </Card>;
}
