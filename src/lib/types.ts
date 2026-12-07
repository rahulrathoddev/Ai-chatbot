export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  isError?: boolean;
}

export interface ChatRequestMessage {
  role: ChatRole;
  content: string;
}

export interface ChatRequestBody {
  messages: ChatRequestMessage[];
  systemPrompt?: string;
  model?: string;
}

export type StreamChunk =
  | { type: "delta"; text: string }
  | { type: "error"; error: string; code?: string }
  | { type: "done" };

export interface SystemPreset {
  id: string;
  label: string;
  description: string;
  prompt: string;
}

export interface StarterPrompt {
  category: string;
  title: string;
  prompt: string;
}

export interface ApiStatusResponse {
  configured: boolean;
  provider: string;
  defaultModel: string;
  availableModels: Array<{ id: string; label: string }>;
}
