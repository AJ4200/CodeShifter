export const GROQ_MODELS = [
  { value: "openai/gpt-oss-120b", label: "GPT-OSS 120B", description: "Best quality" },
  { value: "openai/gpt-oss-20b", label: "GPT-OSS 20B", description: "Fastest" },
] as const;

export type GroqModel = (typeof GROQ_MODELS)[number]["value"];

export function isGroqModel(value: string): value is GroqModel {
  return GROQ_MODELS.some((model) => model.value === value);
}

export interface TranslateBody {
  inputLanguage: string;
  outputLanguage: string;
  inputCode: string;
  model: GroqModel;
}

export interface TranslateResponse {
  code: string;
}
