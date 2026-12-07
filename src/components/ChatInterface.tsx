"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AVAILABLE_MODELS,
  DEFAULT_MODEL,
  DEFAULT_SYSTEM_PROMPT,
  STARTER_PROMPTS,
  SYSTEM_PRESETS,
} from "@/lib/prompts";
import type {
  ApiStatusResponse,
  ChatMessage,
  ChatRequestMessage,
  StreamChunk,
} from "@/lib/types";
import { ChatMessageBubble } from "./ChatMessageBubble";
import {
  AlertIcon,
  MoonIcon,
  PlusIcon,
  SendIcon,
  SlidersIcon,
  SparklesIcon,
  StopIcon,
  SunIcon,
} from "./Icons";
import { SystemPromptModal } from "./SystemPromptModal";

const STORAGE_MESSAGES_KEY = "nova_chat_messages_v1";
const STORAGE_SYSTEM_PROMPT_KEY = "nova_chat_system_prompt_v1";
const STORAGE_MODEL_KEY = "nova_chat_model_v1";
const STORAGE_THEME_KEY = "nova_chat_theme_v1";

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const [availableModels, setAvailableModels] = useState(AVAILABLE_MODELS);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [isPromptModalOpen, setIsPromptModalOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Hydrate client state and theme on mount without SSR mismatch
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedMessages = localStorage.getItem(STORAGE_MESSAGES_KEY);
        if (savedMessages) {
          const parsed = JSON.parse(savedMessages);
          if (Array.isArray(parsed)) {
            setMessages(parsed);
          }
        }
        const savedPrompt = localStorage.getItem(STORAGE_SYSTEM_PROMPT_KEY);
        if (savedPrompt) {
          setSystemPrompt(savedPrompt);
        }
        const savedModel = localStorage.getItem(STORAGE_MODEL_KEY);
        if (savedModel) {
          setSelectedModel(savedModel);
        }
        const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
        const prefersDark =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches;
        const dark = savedTheme ? savedTheme === "dark" : prefersDark;
        setIsDark(dark);
        document.documentElement.classList.toggle("dark", dark);
      } catch {
        // Ignore storage access errors
      } finally {
        setHydrated(true);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Persist messages, prompt, and model after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_SYSTEM_PROMPT_KEY, systemPrompt);
    } catch {
      // Ignore
    }
  }, [systemPrompt, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_MODEL_KEY, selectedModel);
    } catch {
      // Ignore
    }
  }, [selectedModel, hydrated]);

  // Check server API configuration status
  useEffect(() => {
    let cancelled = false;
    fetch("/api/chat")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ApiStatusResponse | null) => {
        if (cancelled || !data) return;
        setApiConfigured(data.configured);
        if (Array.isArray(data.availableModels) && data.availableModels.length > 0) {
          setAvailableModels(data.availableModels);
        }
        setSelectedModel((prev) => {
          const saved = localStorage.getItem(STORAGE_MODEL_KEY);
          return saved || data.defaultModel || prev;
        });
      })
      .catch(() => {
        if (!cancelled) setApiConfigured(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const activePresetLabel = useMemo(() => {
    const preset = SYSTEM_PRESETS.find(
      (p) => p.prompt.trim() === systemPrompt.trim()
    );
    return preset ? preset.label : "Custom";
  }, [systemPrompt]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, next ? "dark" : "light");
    } catch {
      // Ignore
    }
  };

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const streamCompletion = useCallback(
    async (historyForRequest: ChatRequestMessage[], assistantMsgId: string) => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsGenerating(true);
      setStreamingId(assistantMsgId);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: historyForRequest,
            systemPrompt,
            model: selectedModel,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errorMessage = `Request failed with status ${response.status}.`;
          try {
            const errJson = (await response.json()) as { error?: string };
            if (errJson?.error) {
              errorMessage = errJson.error;
            }
          } catch {
            // Use default message
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: errorMessage, isError: true }
                : m
            )
          );
          return;
        }

        if (!response.body) {
          throw new Error("The server returned an empty response stream.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) continue;

            let parsed: StreamChunk;
            try {
              parsed = JSON.parse(line) as StreamChunk;
            } catch {
              continue;
            }

            if (parsed.type === "delta") {
              accumulated += parsed.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: accumulated } : m
                )
              );
            } else if (parsed.type === "error") {
              const errorText = parsed.error || "Streaming error occurred.";
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content: accumulated
                          ? `${accumulated}\n\n> **Error:** ${errorText}`
                          : errorText,
                        isError: !accumulated,
                      }
                    : m
                )
              );
              return;
            }
          }
        }

        // Flush any trailing line left in buffer
        const trailing = buffer.trim();
        if (trailing) {
          try {
            const parsed = JSON.parse(trailing) as StreamChunk;
            if (parsed.type === "delta") {
              accumulated += parsed.text;
            }
          } catch {
            // Ignore incomplete JSON
          }
        }

        if (!accumulated.trim()) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    content:
                      "The model returned an empty response. Please try rephrasing your question.",
                    isError: true,
                  }
                : m
            )
          );
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          setMessages((prev) =>
            prev.filter(
              (m) => !(m.id === assistantMsgId && m.content.trim().length === 0)
            )
          );
          return;
        }

        const msg =
          err instanceof Error
            ? err.message
            : "Unable to connect to the server. Please try again.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, content: msg, isError: true } : m
          )
        );
      } finally {
        abortControllerRef.current = null;
        setIsGenerating(false);
        setStreamingId(null);
      }
    },
    [selectedModel, systemPrompt]
  );

  const sendMessage = useCallback(
    async (textOverride?: string) => {
      const trimmed = (textOverride ?? input).trim();
      if (!trimmed || isGenerating) return;

      const userMessage: ChatMessage = {
        id: createId(),
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };

      const assistantPlaceholder: ChatMessage = {
        id: createId(),
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
      };

      // Exclude prior error placeholders from API conversation history
      const cleanHistory: ChatRequestMessage[] = [
        ...messages
          .filter((m) => !m.isError && m.content.trim().length > 0)
          .map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: trimmed },
      ];

      setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
      if (!textOverride) {
        setInput("");
      }

      await streamCompletion(cleanHistory, assistantPlaceholder.id);
    },
    [input, isGenerating, messages, streamCompletion]
  );

  const handleRetry = useCallback(async () => {
    if (isGenerating) return;
    const cleanMessages = messages.filter((m) => !m.isError);
    if (cleanMessages.length === 0) return;

    const assistantPlaceholder: ChatMessage = {
      id: createId(),
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };

    const historyForRequest: ChatRequestMessage[] = cleanMessages
      .filter((m) => m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages([...cleanMessages, assistantPlaceholder]);
    await streamCompletion(historyForRequest, assistantPlaceholder.id);
  }, [isGenerating, messages, streamCompletion]);

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setInput("");
    setIsGenerating(false);
    setStreamingId(null);
    try {
      localStorage.removeItem(STORAGE_MESSAGES_KEY);
    } catch {
      // Ignore
    }
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <div className="flex h-dvh flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 text-white shadow-sm">
              <SparklesIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Nova AI
                </h1>
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 sm:inline-block dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400">
                  Gemini API
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                General-purpose assistant with conversation memory
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="model-select" className="sr-only">
              Select AI Model
            </label>
            <select
              id="model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              disabled={isGenerating}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none transition hover:border-slate-300 focus:border-indigo-500 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              {availableModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setIsPromptModalOpen(true)}
              title="Customize system prompt"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <SlidersIcon className="h-3.5 w-3.5 text-indigo-500" />
              <span className="hidden sm:inline">{activePresetLabel}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Light mode" : "Dark mode"}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isDark ? (
                <SunIcon className="h-4 w-4 text-amber-400" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </button>
          </div>
        </div>
      </header>

      {/* Missing API Key Banner */}
      {apiConfigured === false && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="mx-auto flex max-w-4xl items-center gap-2">
            <AlertIcon className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>API Key Not Configured:</strong> Add{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono dark:bg-amber-900/60">
                GEMINI_API_KEY=your_key
              </code>{" "}
              to{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono dark:bg-amber-900/60">
                .env.local
              </code>{" "}
              and restart the dev server to enable responses.
            </span>
          </div>
        </div>
      )}

      {/* Main Conversation Viewport */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-4xl">
          {messages.length === 0 ? (
            <div className="flex min-h-[58vh] flex-col items-center justify-center py-6 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
                <SparklesIcon className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                What would you like to explore today?
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Ask anything about coding, science, writing, math, or everyday ideas.
                Responses stream in real time with Markdown formatting and chat memory.
              </p>

              <div className="mt-8 grid w-full max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-2">
                {STARTER_PROMPTS.map((starter) => (
                  <button
                    key={starter.title}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => void sendMessage(starter.prompt)}
                    className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
                  >
                    <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      {starter.category}
                    </span>
                    <div className="mt-2 text-sm font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                      {starter.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {starter.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((message, idx) => (
                <ChatMessageBubble
                  key={message.id}
                  message={message}
                  isStreaming={isGenerating && streamingId === message.id}
                  canRetry={idx === messages.length - 1 && !isGenerating}
                  onRetry={() => void handleRetry()}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </main>

      {/* Bottom Message Composer */}
      <footer className="border-t border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto max-w-4xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 shadow-xs transition focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900 dark:focus-within:border-indigo-400 dark:focus-within:bg-slate-900"
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              maxLength={16000}
              placeholder="Ask anything on any topic..."
              aria-label="Chat message input"
              className="max-h-44 min-h-[42px] flex-1 resize-none bg-transparent px-2.5 py-2 text-[15px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {isGenerating ? (
              <button
                type="button"
                onClick={stopGeneration}
                aria-label="Stop generating"
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-500"
              >
                <StopIcon className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
              >
                <SendIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            )}
          </form>
          <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-slate-400 dark:text-slate-500">
            <span>
              {messages.length > 0
                ? `${messages.filter((m) => !m.isError).length} messages in current chat`
                : "Ready to chat"}
            </span>
            <span>Persona: {activePresetLabel} • Keys secured server-side</span>
          </div>
        </div>
      </footer>

      <SystemPromptModal
        key={`${isPromptModalOpen}-${systemPrompt}`}
        isOpen={isPromptModalOpen}
        systemPrompt={systemPrompt}
        onSave={setSystemPrompt}
        onClose={() => setIsPromptModalOpen(false)}
      />
    </div>
  );
}
