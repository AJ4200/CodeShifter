import type { GroqModel } from "../types/types";

interface Rule {
  language: string;
  patterns: [RegExp, number][];
}

export interface DetectionResult {
  language: string;
  source: "local" | "groq";
}

const rules: Rule[] = [
  { language: "Vue", patterns: [[/<template[\s>]/, 6], [/<script\s+setup/, 6], [/<style\s+scoped/, 5]] },
  { language: "SwiftUI", patterns: [[/\bimport\s+SwiftUI\b/, 8], [/\bstruct\b[\s\S]{0,80}:\s*\w*View\b/, 5]] },
  { language: "PHP", patterns: [[/<\?php\b/, 10], [/\$\w+\s*=|->\w+\(/, 2]] },
  { language: "HTML", patterns: [[/<!doctype\s+html/i, 10], [/<html[\s>]/i, 8], [/<(?:body|head|main|section|div)[\s>]/i, 4]] },
  { language: "CSS", patterns: [[/(?:^|\n)\s*[^@\n{}]+[{][\s\S]{0,120}:\s*[^;{}]+;/m, 4], [/\b(?:display|color|background|font-size|padding|margin)\s*:/, 3]] },
  { language: "TSX", patterns: [[/\b(?:interface|type)\s+\w+\s*[={]/, 4], [/<[A-Z][\w.]*(?:\s|>)/, 3], [/:\s*(?:string|number|boolean|unknown)\b/, 2]] },
  { language: "JSX", patterns: [[/(?:import\s+React|from\s+["']react["'])/, 5], [/<[A-Z][\w.]*(?:\s|>)/, 4]] },
  { language: "TypeScript", patterns: [[/\b(?:interface|enum|namespace)\s+\w+/, 6], [/\btype\s+\w+\s*=/, 5], [/(?:const|let|function)\s+\w+(?:\([^)]*\))?\s*:\s*\w+/, 4]] },
  { language: "JavaScript", patterns: [[/\b(?:const|let|var)\s+\w+\s*=/, 2], [/\bconsole\.(?:log|error)\(/, 3], [/\bexport\s+(?:default\s+)?(?:function|class|const)/, 3], [/\bfunction\s+\w+\s*\(/, 2]] },
  { language: "Python", patterns: [[/^\s*def\s+\w+\s*\([^)]*\)\s*:/m, 7], [/^\s*class\s+\w+(?:\([^)]*\))?\s*:/m, 6], [/\b(?:print|range|len)\(/, 2], [/\b(?:True|False|None)\b/, 2]] },
  { language: "C#", patterns: [[/\busing\s+System\b/, 7], [/\bnamespace\s+\w+/, 5], [/\bConsole\.WriteLine\b/, 6], [/\bpublic\s+(?:class|static|void)\b/, 3]] },
  { language: "Java", patterns: [[/\bpublic\s+(?:static\s+)?class\b/, 7], [/\bSystem\.out\.print(?:ln)?\(/, 7], [/\bimport\s+java\./, 6], [/\bpublic\s+static\s+void\s+main\b/, 5]] },
  { language: "Kotlin", patterns: [[/\bfun\s+main\s*\(/, 8], [/\b(?:data\s+class|object\s+\w+|when\s*\()/, 5], [/\bval\s+\w+\s*[=:]/, 3]] },
  { language: "C++", patterns: [[/#include\s*<iostream>/, 8], [/\bstd::/, 6], [/\b(?:cout|cin)\s*<<?/, 5]] },
  { language: "Objective-C", patterns: [[/#import\s*<|@interface\s+|@implementation\b/, 8], [/\b(?:NSString|NSLog|NSObject)\b/, 5]] },
  { language: "C", patterns: [[/#include\s*<stdio\.h>/, 8], [/\b(?:printf|scanf|malloc|free)\s*\(/, 4], [/\bint\s+main\s*\(/, 3]] },
  { language: "Go", patterns: [[/^\s*package\s+\w+/m, 8], [/\bfunc\s+(?:\([^)]*\)\s*)?\w+\s*\(/, 6], [/\bimport\s*\(/, 3], [/\bfmt\./, 4]] },
  { language: "Rust", patterns: [[/\bfn\s+main\s*\(/, 8], [/\blet\s+mut\s+/, 6], [/\b(?:println!|use\s+std::|impl\s+)/, 5]] },
  { language: "Swift", patterns: [[/\bimport\s+(?:Foundation|UIKit|AppKit)\b/, 7], [/\b(?:let|var)\s+\w+\s*:\s*\w+/, 4], [/\bfunc\s+\w+\s*\(/, 4]] },
  { language: "Dart", patterns: [[/\bvoid\s+main\s*\(\s*\)/, 6], [/\b(?:final|var|late)\s+\w+\s*=/, 3], [/\bWidget\s+build\b/, 5]] },
  { language: "Bash", patterns: [[/^#!.*\b(?:ba)?sh\b/m, 10], [/\b(?:echo|chmod|mkdir|grep|awk|sed)\b/, 3], [/\$\{?\w+\}?/, 2]] },
  { language: "Powershell", patterns: [[/\b(?:Write-Host|Get-ChildItem|Set-Location|ForEach-Object)\b/, 7], [/\$\w+\s*=\s*/, 2], [/-(?:eq|ne|match|replace)\b/, 2]] },
  { language: "SQL", patterns: [[/\bSELECT\b[\s\S]{0,120}\bFROM\b/i, 6], [/\b(?:CREATE|ALTER|DROP)\s+TABLE\b/i, 7], [/\bINSERT\s+INTO\b/i, 6]] },
  { language: "PL/SQL", patterns: [[/\bBEGIN\b[\s\S]{0,200}\bEXCEPTION\b/i, 8], [/\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:PROCEDURE|FUNCTION)\b/i, 8], [/\bEND\s*;\s*\/?/i, 4]] },
  { language: "NoSQL", patterns: [[/\bdb\.\w+\.(?:find|aggregate|insertOne|updateOne)\b/, 8], [/\b(?:\$match|\$group|\$project)\b/, 5]] },
  { language: "R", patterns: [[/<-/, 6], [/\b(?:library|data\.frame|ggplot)\s*\(/, 5], [/\bfunction\s*\([^)]*\)\s*{/, 3]] },
  { language: "Julia", patterns: [[/\bfunction\s+\w+\([^)]*\)\s*$/m, 5], [/\bprintln\s*\(/, 3], [/^\s*end\s*$/m, 2]] },
  { language: "Matlab", patterns: [[/^\s*function\b[\s\S]{0,50}\bend\s*$/m, 7], [/\b(?:disp|linspace|zeros|ones)\s*\(/, 5], [/\b(?:plot|mesh|fprintf)\s*\(/, 2]] },
  { language: "Ruby", patterns: [[/^\s*def\s+\w+[^\n]*$/m, 5], [/\bputs\s+/, 4], [/\brequire\s+["']/, 3], [/\b(?:nil|elsif)\b/, 3]] },
  { language: "Perl", patterns: [[/\buse\s+(?:strict|warnings);/, 8], [/\bmy\s+\$/, 6], [/->\w+\s*\(/, 3]] },
  { language: "Lua", patterns: [[/^\s*(?:local\s+)?function\b/m, 6], [/\blocal\s+\w+\s*=/, 4], [/^\s*end\s*$/m, 2]] },
  { language: "Dart", patterns: [[/\bimport\s+["']dart:/, 8]] },
  { language: "Scala", patterns: [[/\bobject\s+\w+\s*(?:extends)?/, 6], [/\bdef\s+\w+\s*\([^)]*\)\s*[:=]/, 4], [/\bval\s+\w+\s*:/, 3]] },
  { language: "Groovy", patterns: [[/\bdef\s+\w+\s*=/, 6], [/\bprintln\s+/, 3]] },
  { language: "Clojure", patterns: [[/\(defn?\s+/, 7], [/\(let\s*\[/, 5], [/\(ns\s+\w+/, 6]] },
  { language: "Elixir", patterns: [[/\bdefmodule\s+/, 8], [/\bIO\.(?:puts|inspect)\b/, 6], [/\bdefp?\s+/, 3]] },
  { language: "Haskell", patterns: [[/\bmodule\s+\w+(?:\.\w+)*\s+where\b/, 8], [/::\s*[\w()[\], ]+->/, 5], [/\bmain\s*=/, 4]] },
  { language: "Racket", patterns: [[/^#lang\s+racket/m, 10], [/\(\s*(?:define|lambda)\b/, 5]] },
  { language: "Lisp", patterns: [[/\(\s*(?:defun|let|setq|lambda)\b/, 6], [/\(\s*format\s+[tT]\b/, 5]] },
  { language: "COBOL", patterns: [[/\bIDENTIFICATION\s+DIVISION\b/i, 10], [/\bPROGRAM-ID\./i, 8], [/\bPROCEDURE\s+DIVISION\b/i, 7]] },
  { language: "Fortran", patterns: [[/\bPROGRAM\s+\w+/i, 7], [/\bIMPLICIT\s+NONE\b/i, 8], [/\b(?:INTEGER|REAL)\s*::/, 4]] },
  { language: "Pascal", patterns: [[/\bprogram\s+\w+\s*;/i, 7], [/\bbegin\b[\s\S]{0,100}\bend\./i, 6], [/\bwriteln\s*\(/i, 5]] },
  { language: "Visual Basic .NET", patterns: [[/\b(?:Sub|Function)\s+\w+\s*\(/i, 5], [/\bImports\s+System\b/i, 8], [/\bEnd\s+(?:Sub|Function|Class)\b/i, 6]] },
  { language: "SAS", patterns: [[/^\s*DATA\s+\w+\s*;/im, 8], [/\bPROC\s+\w+\s+(?:DATA=)?/i, 7], [/\b(?:RUN|QUIT)\s*;/i, 3]] },
  { language: "CoffeeScript", patterns: [[/->\s*$/m, 5], [/\b(?:class|extends)\s+\w+/, 3], [/\bconsole\.(?:log|error)\s+/, 3]] },
  { language: "Assembly Language", patterns: [[/^\s*\.(?:text|global|data)\b/m, 6], [/^\s*(?:mov|push|pop|call|ret)\b/m, 4]] },
];

export function detectLanguageLocally(code: string): string | null {
  const sample = code.slice(0, 12000);
  const scores = rules
    .map((rule) => ({
      language: rule.language,
      score: rule.patterns.reduce(
        (total, [pattern, weight]) => total + (pattern.test(sample) ? weight : 0),
        0,
      ),
    }))
    .sort((left, right) => right.score - left.score);
  const [best, second] = scores;
  if (!best || best.score < 6 || best.score - (second?.score ?? 0) < 2) return null;
  return best.language;
}

export async function detectCodeLanguage(
  code: string,
  model: GroqModel,
  signal?: AbortSignal,
): Promise<DetectionResult | null> {
  const local = detectLanguageLocally(code);
  if (local) return { language: local, source: "local" };
  const response = await fetch("/api/detect-language", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, model }),
    signal,
  });
  if (!response.ok) throw new Error((await response.text()) || "Language detection failed.");
  const payload: unknown = await response.json();
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("language" in payload) ||
    (payload.language !== null && typeof payload.language !== "string")
  ) {
    throw new Error("Language detection returned an invalid response.");
  }
  return payload.language ? { language: payload.language, source: "groq" } : null;
}
