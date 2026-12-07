import { GoogleGenAI, type Content } from "@google/genai";
import { NextResponse } from "next/server";
import {
  AVAILABLE_MODELS,
  DEFAULT_MODEL,
  DEFAULT_SYSTEM_PROMPT,
} from "@/lib/prompts";
import type {
  ApiStatusResponse,
  ChatRequestBody,
  ChatRequestMessage,
  StreamChunk,
} from "@/lib/types";

const MAX_MESSAGES = 50;
const MAX_MESSAGE_CHARS = 16000;
const MAX_SYSTEM_PROMPT_CHARS = 4000;

function getApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  return key && key.trim().length > 0 ? key.trim() : undefined;
}

function getDefaultModel(): string {
  const envModel = process.env.GEMINI_MODEL?.trim();
  return envModel && envModel.length > 0 ? envModel : DEFAULT_MODEL;
}

function normalizeModel(requestedModel?: string): string {
  if (typeof requestedModel === "string" && requestedModel.trim().length > 0) {
    const allowed = AVAILABLE_MODELS.some((m) => m.id === requestedModel.trim());
    if (allowed) {
      return requestedModel.trim();
    }
  }
  return getDefaultModel();
}

function validateMessages(raw: unknown): ChatRequestMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) {
    return null;
  }

  const trimmed = raw.slice(-MAX_MESSAGES);
  const valid: ChatRequestMessage[] = [];

  for (const item of trimmed) {
    if (!item || typeof item !== "object") {
      return null;
    }
    const candidate = item as Record<string, unknown>;
    if (candidate.role !== "user" && candidate.role !== "assistant") {
      return null;
    }
    if (typeof candidate.content !== "string") {
      return null;
    }
    const content = candidate.content.trim();
    if (!content || content.length > MAX_MESSAGE_CHARS) {
      return null;
    }
    valid.push({ role: candidate.role, content });
  }

  // Gemini expects conversation history to start with a user turn.
  const firstUserIdx = valid.findIndex((m) => m.role === "user");
  if (firstUserIdx === -1) {
    return null;
  }

  return valid.slice(firstUserIdx);
}

function toGeminiContents(messages: ChatRequestMessage[]): Content[] {
  return messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));
}

function classifyApiError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === "string" ? err : "Unknown error";
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("unauthorized") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return {
      status: 401,
      code: "INVALID_API_KEY",
      message:
        "The Gemini API key was rejected. Check GEMINI_API_KEY in your .env.local file and restart the server.",
    };
  }

  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted")
  ) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      message:
        "API rate limit or quota exceeded. Please wait a moment and try again.",
    };
  }

  if (lower.includes("not found") || lower.includes("404")) {
    return {
      status: 400,
      code: "MODEL_NOT_FOUND",
      message:
        "The selected Gemini model is unavailable for this API key. Try switching to Gemini 3.5 Flash Lite.",
    };
  }

  if (
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded")
  ) {
    return {
      status: 503,
      code: "MODEL_OVERLOADED",
      message:
        "The selected Gemini model is temporarily experiencing high demand. Please retry in a moment or switch to another model.",
    };
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("enotfound") ||
    lower.includes("network") ||
    lower.includes("timeout")
  ) {
    return {
      status: 502,
      code: "NETWORK_ERROR",
      message:
        "Could not reach the Gemini API due to a network error. Please verify your internet connection and retry.",
    };
  }

  return {
    status: 500,
    code: "AI_PROVIDER_ERROR",
    message: rawMessage || "Failed to generate a response from the AI model.",
  };
}

export async function GET() {
  const configured = Boolean(getApiKey());
  const defaultModel = getDefaultModel();
  const hasDefaultInList = AVAILABLE_MODELS.some((m) => m.id === defaultModel);
  const availableModels = hasDefaultInList
    ? AVAILABLE_MODELS
    : [{ id: defaultModel, label: defaultModel }, ...AVAILABLE_MODELS];

  const payload: ApiStatusResponse = {
    configured,
    provider: "Google Gemini",
    defaultModel,
    availableModels,
  };

  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        code: "MISSING_API_KEY",
        error:
          "Server is missing GEMINI_API_KEY. Create a .env.local file with GEMINI_API_KEY=your_key and restart the Next.js server.",
      },
      { status: 503 }
    );
  }

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json(
      { code: "INVALID_JSON", error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const messages = validateMessages(body?.messages);
  if (!messages) {
    return NextResponse.json(
      {
        code: "INVALID_MESSAGES",
        error:
          "Please provide a non-empty conversation history with valid user and assistant messages.",
      },
      { status: 400 }
    );
  }

  const systemInstruction =
    typeof body.systemPrompt === "string" && body.systemPrompt.trim().length > 0
      ? body.systemPrompt.trim().slice(0, MAX_SYSTEM_PROMPT_CHARS)
      : DEFAULT_SYSTEM_PROMPT;

  const model = normalizeModel(body.model);
  const ai = new GoogleGenAI({ apiKey });

  let streamResponse: AsyncIterable<{ text?: string }>;
  try {
    streamResponse = await ai.models.generateContentStream({
      model,
      contents: toGeminiContents(messages),
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });
  } catch (err) {
    const classified = classifyApiError(err);
    return NextResponse.json(
      { code: classified.code, error: classified.message },
      { status: classified.status }
    );
  }

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: StreamChunk) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(chunk)}\n`));
      };

      try {
        for await (const chunk of streamResponse) {
          if (request.signal.aborted) {
            break;
          }
          const text = chunk.text ?? "";
          if (text.length > 0) {
            send({ type: "delta", text });
          }
        }
        send({ type: "done" });
      } catch (err) {
        if (!request.signal.aborted) {
          const classified = classifyApiError(err);
          send({
            type: "error",
            code: classified.code,
            error: classified.message,
          });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
