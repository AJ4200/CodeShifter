export interface EqualSegment {
  type: "equal";
  id: number;
  lines: string[];
}

export interface ChangeSegment {
  type: "change";
  id: number;
  oldLines: string[];
  newLines: string[];
  oldStart: number;
  newStart: number;
}

export type DiffSegment = EqualSegment | ChangeSegment;

type Operation =
  | { type: "equal"; line: string }
  | { type: "remove"; line: string }
  | { type: "add"; line: string };

function operations(beforeLines: string[], afterLines: string[]): Operation[] {
  const oldLength = beforeLines.length;
  const newLength = afterLines.length;
  if (oldLength > 600 || newLength > 600) {
    return [
      ...beforeLines.map((line) => ({ type: "remove" as const, line })),
      ...afterLines.map((line) => ({ type: "add" as const, line })),
    ];
  }

  const width = newLength + 1;
  const matrix = new Uint32Array((oldLength + 1) * width);
  for (let oldIndex = oldLength - 1; oldIndex >= 0; oldIndex -= 1) {
    for (let newIndex = newLength - 1; newIndex >= 0; newIndex -= 1) {
      const index = oldIndex * width + newIndex;
      matrix[index] = beforeLines[oldIndex] === afterLines[newIndex]
        ? matrix[(oldIndex + 1) * width + newIndex + 1] + 1
        : Math.max(matrix[(oldIndex + 1) * width + newIndex], matrix[oldIndex * width + newIndex + 1]);
    }
  }

  const result: Operation[] = [];
  let oldIndex = 0;
  let newIndex = 0;
  while (oldIndex < oldLength || newIndex < newLength) {
    if (
      oldIndex < oldLength &&
      newIndex < newLength &&
      beforeLines[oldIndex] === afterLines[newIndex]
    ) {
      result.push({ type: "equal", line: beforeLines[oldIndex] });
      oldIndex += 1;
      newIndex += 1;
    } else if (
      newIndex >= newLength ||
      (oldIndex < oldLength &&
        matrix[(oldIndex + 1) * width + newIndex] >=
          matrix[oldIndex * width + newIndex + 1])
    ) {
      result.push({ type: "remove", line: beforeLines[oldIndex] });
      oldIndex += 1;
    } else {
      result.push({ type: "add", line: afterLines[newIndex] });
      newIndex += 1;
    }
  }
  return result;
}

export function createCodeDiff(before: string, after: string): DiffSegment[] {
  const changes = operations(before.split("\n"), after.split("\n"));
  const segments: DiffSegment[] = [];
  let oldLine = 1;
  let newLine = 1;
  let index = 0;
  while (index < changes.length) {
    if (changes[index].type === "equal") {
      const lines: string[] = [];
      while (index < changes.length && changes[index].type === "equal") {
        lines.push(changes[index].line);
        oldLine += 1;
        newLine += 1;
        index += 1;
      }
      segments.push({ type: "equal", id: segments.length, lines });
      continue;
    }

    const oldLines: string[] = [];
    const newLines: string[] = [];
    const oldStart = oldLine;
    const newStart = newLine;
    while (index < changes.length && changes[index].type !== "equal") {
      if (changes[index].type === "remove") {
        oldLines.push(changes[index].line);
        oldLine += 1;
      } else {
        newLines.push(changes[index].line);
        newLine += 1;
      }
      index += 1;
    }
    segments.push({ type: "change", id: segments.length, oldLines, newLines, oldStart, newStart });
  }
  return segments;
}

export function applyDiffDecisions(segments: DiffSegment[], decisions: Record<number, boolean>) {
  const lines: string[] = [];
  for (const segment of segments) {
    if (segment.type === "equal") lines.push(...segment.lines);
    else lines.push(...(decisions[segment.id] === false ? segment.oldLines : segment.newLines));
  }
  return lines.join("\n");
}

export function getReviewWarnings(before: string, after: string): string[] {
  const warnings: string[] = [];
  const count = (text: string, pattern: RegExp) => (text.match(pattern) || []).length;
  if (count(before, /\b(return|throw|break|continue)\b/g) !== count(after, /\b(return|throw|break|continue)\b/g)) {
    warnings.push("Control flow changed. Verify exits, errors, and edge-case returns.");
  }
  if (count(before, /\b(async|await|Promise|thread|goroutine|parallel)\b/g) !== count(after, /\b(async|await|Promise|thread|goroutine|parallel)\b/g)) {
    warnings.push("Concurrency changed. Verify timing, ordering, cancellation, and shared state.");
  }
  if (count(before, /\b(fetch|http|https|socket|database|query|readFile|writeFile)\b/gi) !== count(after, /\b(fetch|http|https|socket|database|query|readFile|writeFile)\b/gi)) {
    warnings.push("I/O-related code changed. Verify network, storage, and data-access behavior.");
  }
  const beforeApis = [...before.matchAll(/\b(?:function|def|fn|class|interface|func)\s+([A-Za-z_$][\w$]*)/g)].map((match) => match[1]).sort();
  const afterApis = [...after.matchAll(/\b(?:function|def|fn|class|interface|func)\s+([A-Za-z_$][\w$]*)/g)].map((match) => match[1]).sort();
  if (beforeApis.join("|") !== afterApis.join("|")) {
    warnings.push("Named functions, classes, or interfaces changed. Check public API compatibility.");
  }
  return warnings;
}
