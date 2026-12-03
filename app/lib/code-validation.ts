export interface CodeValidation {
  passed: boolean;
  message: string;
}

export function validateCodeOutput(code: string): CodeValidation {
  if (!code.trim()) return { passed: false, message: "No output to review yet." };
  if (/```/.test(code)) {
    return { passed: false, message: "Markdown code fences are still present." };
  }

  const stack: string[] = [];
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  let quote = "";
  let lineComment = false;
  let blockComment = false;
  let escaped = false;
  for (let index = 0; index < code.length; index += 1) {
    const char = code[index];
    const next = code[index + 1];
    if (lineComment) {
      if (char === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if (char === "/" && next === "/") {
      lineComment = true;
      index += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      blockComment = true;
      index += 1;
      continue;
    }
    if (char === "(" || char === "[" || char === "{") stack.push(char);
    if (char in pairs) {
      if (stack.at(-1) !== pairs[char]) {
        return { passed: false, message: `Unmatched closing delimiter: ${char}` };
      }
      stack.pop();
    }
  }
  if (quote) return { passed: false, message: `Unclosed ${quote === "`" ? "template" : "string"} literal.` };
  if (stack.length > 0) return { passed: false, message: "Unclosed bracket or brace detected." };
  return { passed: true, message: "Basic checks passed. Compile and test before use." };
}

export function codeFileExtension(language?: string) {
  const extensions: Record<string, string> = {
    "Assembly Language": "asm", Bash: "sh", C: "c", "C#": "cs", "C++": "cpp",
    Clojure: "clj", COBOL: "cob", CoffeeScript: "coffee", CSS: "css", Dart: "dart",
    Elixir: "ex", Fortran: "f90", Go: "go", Groovy: "groovy", Haskell: "hs",
    HTML: "html", Java: "java", JavaScript: "js", JSX: "jsx", Julia: "jl",
    Kotlin: "kt", Lisp: "lisp", Lua: "lua", Matlab: "m", "NoSQL": "mongo",
    "Objective-C": "m", Pascal: "pas", Perl: "pl", PHP: "php", "PL/SQL": "sql",
    Powershell: "ps1", Python: "py", R: "R", Racket: "rkt", Ruby: "rb",
    Rust: "rs", SAS: "sas", Scala: "scala", SQL: "sql", Swift: "swift",
    SwiftUI: "swift", TSX: "tsx", TypeScript: "ts", "Visual Basic .NET": "vb", Vue: "vue",
  };
  return language ? extensions[language] || "txt" : "txt";
}
