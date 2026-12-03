export const optimizationGoals = [
  {
    value: "balanced",
    label: "Balanced",
    description: "Performance, clarity, and maintainability",
  },
  {
    value: "performance",
    label: "Performance",
    description: "Runtime speed and resource usage",
  },
  {
    value: "readability",
    label: "Readability",
    description: "Clear, idiomatic, maintainable code",
  },
  {
    value: "security",
    label: "Security",
    description: "Safer handling and defensive checks",
  },
] as const;

export type OptimizationGoal = (typeof optimizationGoals)[number]["value"];

export interface OptimizationResult {
  code: string;
  summary: string;
  improvements: string[];
}

export function isOptimizationResult(value: unknown): value is OptimizationResult {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.code === "string" &&
    !!result.code.trim() &&
    typeof result.summary === "string" &&
    !!result.summary.trim() &&
    Array.isArray(result.improvements) &&
    result.improvements.length > 0 &&
    result.improvements.length <= 10 &&
    result.improvements.every((item) => typeof item === "string" && !!item.trim())
  );
}
