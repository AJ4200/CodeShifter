export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ProjectTemplate {
  description: string;
  instructions: string;
  files: { path: string; content: string }[];
}

export function isProjectTemplate(value: unknown): value is ProjectTemplate {
  if (typeof value !== "object" || value === null) return false;
  const template = value as Record<string, unknown>;
  return (
    typeof template.description === "string" &&
    typeof template.instructions === "string" &&
    Array.isArray(template.files) &&
    template.files.every((file) =>
      typeof file === "object" &&
      file !== null &&
      typeof (file as Record<string, unknown>).path === "string" &&
      typeof (file as Record<string, unknown>).content === "string",
    )
  );
}
