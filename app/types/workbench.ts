export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ProjectTemplate {
  description: string;
  instructions: string;
  files: { path: string; content: string }[];
}
