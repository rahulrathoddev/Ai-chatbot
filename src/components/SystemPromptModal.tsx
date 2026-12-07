"use client";

import React, { useState } from "react";
import { DEFAULT_SYSTEM_PROMPT, SYSTEM_PRESETS } from "@/lib/prompts";
import { CloseIcon, SlidersIcon } from "./Icons";

interface SystemPromptModalProps {
  isOpen: boolean;
  systemPrompt: string;
  onSave: (newPrompt: string) => void;
  onClose: () => void;
}

export function SystemPromptModal({
  isOpen,
  systemPrompt,
  onSave,
  onClose,
}: SystemPromptModalProps) {
  const [draft, setDraft] = useState(systemPrompt);

  if (!isOpen) return null;

  const matchingPreset = SYSTEM_PRESETS.find((p) => p.prompt.trim() === draft.trim());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim() || DEFAULT_SYSTEM_PROMPT;
    onSave(cleaned);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-prompt-title"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <SlidersIcon className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="system-prompt-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                System Prompt &amp; Persona
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Defines how the AI behaves and formats answers across the conversation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Presets
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SYSTEM_PRESETS.map((preset) => {
                const active = matchingPreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraft(preset.prompt)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/40 dark:border-indigo-400 dark:bg-indigo-500/10"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {preset.label}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {preset.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="system-prompt-textarea"
                className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                System Instructions
              </label>
              <span className="text-xs text-slate-400">
                {draft.length} / 4000 chars
              </span>
            </div>
            <textarea
              id="system-prompt-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={4000}
              rows={7}
              placeholder="Describe the assistant's role, tone, and formatting rules..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_SYSTEM_PROMPT)}
              className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Reset to Default
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
              >
                Apply System Prompt
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
