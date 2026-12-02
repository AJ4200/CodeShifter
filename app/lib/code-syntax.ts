import { StreamLanguage, type StreamParser } from "@codemirror/language";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { php } from "@codemirror/lang-php";
import { c, cpp, csharp, dart, java, kotlin, objectiveC, scala } from "@codemirror/legacy-modes/mode/clike";
import { clojure } from "@codemirror/legacy-modes/mode/clojure";
import { cobol } from "@codemirror/legacy-modes/mode/cobol";
import { coffeeScript } from "@codemirror/legacy-modes/mode/coffeescript";
import { commonLisp } from "@codemirror/legacy-modes/mode/commonlisp";
import { css } from "@codemirror/legacy-modes/mode/css";
import { fortran } from "@codemirror/legacy-modes/mode/fortran";
import { gas } from "@codemirror/legacy-modes/mode/gas";
import { go } from "@codemirror/legacy-modes/mode/go";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { haskell } from "@codemirror/legacy-modes/mode/haskell";
import { julia } from "@codemirror/legacy-modes/mode/julia";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { octave } from "@codemirror/legacy-modes/mode/octave";
import { pascal } from "@codemirror/legacy-modes/mode/pascal";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { python } from "@codemirror/legacy-modes/mode/python";
import { r } from "@codemirror/legacy-modes/mode/r";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { rust } from "@codemirror/legacy-modes/mode/rust";
import { sas } from "@codemirror/legacy-modes/mode/sas";
import { scheme } from "@codemirror/legacy-modes/mode/scheme";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { plSQL, standardSQL } from "@codemirror/legacy-modes/mode/sql";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { vb } from "@codemirror/legacy-modes/mode/vb";

const streamModes: Record<string, StreamParser<unknown>> = {
  "Assembly Language": gas, Bash: shell, C: c, "C#": csharp, "C++": cpp,
  Clojure: clojure, COBOL: cobol, CoffeeScript: coffeeScript, CSS: css,
  Dart: dart, Fortran: fortran, Go: go, Groovy: groovy, Haskell: haskell,
  Java: java, Julia: julia, Kotlin: kotlin, Lisp: commonLisp, Lua: lua,
  Matlab: octave, "Objective-C": objectiveC, Pascal: pascal, Perl: perl,
  "PL/SQL": plSQL, Powershell: powerShell, Python: python, R: r,
  Racket: scheme, Ruby: ruby, Rust: rust, SAS: sas, Scala: scala,
  SQL: standardSQL, Swift: swift, SwiftUI: swift, "Visual Basic .NET": vb,
};

export function codeSyntax(language: string, hasPhpTags = true) {
  if (language === "JavaScript" || language === "JSX") return [javascript({ jsx: true })];
  if (language === "TypeScript" || language === "TSX") return [javascript({ typescript: true, jsx: language === "TSX" })];
  if (language === "HTML" || language === "Vue") return [html()];
  if (language === "PHP") return [php({ plain: !hasPhpTags })];
  const mode = streamModes[language];
  return mode ? [StreamLanguage.define(mode)] : [];
}
