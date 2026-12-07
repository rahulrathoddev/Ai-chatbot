"use client";

import React, { useState } from "react";
import type { ChatMessage } from "@/lib/types";
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  RefreshIcon,
  SparklesIcon,
} from "./Icons";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ChatMessageBubbleProps {
  message: ChatMessage;
  isStreaming: boolean;
  canRetry: boolean;
  onRetry: () => void;
}

function formatTime(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function ChatMessageBubble({
  message,
  isStreaming,
  canRetry,
  onRetry,
}: ChatMessageBubbleProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  };

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="group max-w-[85%] sm:max-w-[75%]">
          <div className="rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-3 text-[15px] leading-relaxed text-white shadow-sm whitespace-pre-wrap break-words dark:bg-indigo-500">
            {message.content}
          </div>
          <div className="mt-1 flex justify-end px-1 text-[11px] text-slate-400 dark:text-slate-500">
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    );
  }

  const showThinkingDots = isStreaming && message.content.length === 0;

  return (
    <div className="flex items-start gap-3">
      <div
        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border shadow-xs ${
          message.isError
            ? "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-400"
            : "border-indigo-200/80 bg-gradient-to-br from-indigo-500 to-violet-600 text-white dark:border-indigo-500/30"
        }`}
      >
        {message.isError ? (
          <AlertIcon className="h-4 w-4" />
        ) : (
          <SparklesIcon className="h-4 w-4" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div
          className={`rounded-2xl rounded-tl-sm px-4 py-3 shadow-xs ${
            message.isError
              ? "border border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
              : "border border-slate-200/80 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          }`}
        >
          {showThinkingDots ? (
            <div
              className="flex items-center gap-1.5 py-1 text-sm text-slate-500 dark:text-slate-400"
              aria-label="Generating response"
            >
              <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.3s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.15s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" />
              <span className="ml-1.5 text-xs font-medium">Thinking...</span>
            </div>
          ) : message.isError ? (
            <div className="space-y-2 text-sm">
              <p className="font-medium">{message.content}</p>
              {canRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200 dark:hover:bg-rose-900/60"
                >
                  <RefreshIcon className="h-3.5 w-3.5" />
                  Retry last message
                </button>
              )}
            </div>
          ) : (
            <div>
              <MarkdownRenderer content={message.content} />
              {isStreaming && (
                <span
                  className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-indigo-500 align-middle"
                  aria-hidden="true"
                />
              )}
            </div>
          )}
        </div>

        {!showThinkingDots && !message.isError && (
          <div className="mt-1 flex items-center gap-3 px-1 text-[11px] text-slate-400 dark:text-slate-500">
            <span>{formatTime(message.createdAt)}</span>
            {!isStreaming && message.content.length > 0 && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                {copied ? (
                  <>
                    <CheckIcon className="h-3 w-3 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Copied
                    </span>
                  </>
                ) : (
                  <>
                    <CopyIcon className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
