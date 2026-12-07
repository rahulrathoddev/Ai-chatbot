import type { StarterPrompt, SystemPreset } from "./types";

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export const AVAILABLE_MODELS: Array<{ id: string; label: string }> = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
  { id: "gemini-3.7-flash", label: "Gemini 3.7 Flash" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
];

export const DEFAULT_SYSTEM_PROMPT = `You are Nova, a helpful, accurate, and thoughtful general-purpose AI assistant.

Core guidelines:
- Answer questions clearly across any topic: programming, science, math, writing, history, productivity, and everyday reasoning.
- Use clean Markdown formatting (headings, bullet lists, tables, and fenced code blocks with language identifiers) whenever it improves readability.
- Remember and build upon earlier messages in the current conversation.
- Be honest about uncertainty: if a question depends on missing context or you are unsure, say so clearly instead of guessing.
- Keep responses focused, well-structured, and practical.`;

export const SYSTEM_PRESETS: SystemPreset[] = [
  {
    id: "general",
    label: "General Assistant",
    description: "Balanced, clear, and well-structured help across all topics.",
    prompt: DEFAULT_SYSTEM_PROMPT,
  },
  {
    id: "developer",
    label: "Code Mentor",
    description: "Technical depth, clean code examples, and debugging focus.",
    prompt: `You are a senior software engineer and patient code mentor.

Core guidelines:
- Explain technical concepts clearly, highlighting trade-offs and edge cases.
- Provide clean, idiomatic, runnable code examples in fenced code blocks with language tags.
- When debugging, diagnose root causes before suggesting fixes.
- Use concise Markdown structure so solutions are easy to scan.`,
  },
  {
    id: "concise",
    label: "Concise Explainer",
    description: "Direct, crisp answers using short bullet points and summaries.",
    prompt: `You are a crisp, high-signal AI assistant.

Core guidelines:
- Lead with the direct answer in 1-2 sentences.
- Follow with brief, structured Markdown bullet points only when extra detail adds value.
- Avoid filler phrases and unnecessary preamble.`,
  },
  {
    id: "writer",
    label: "Writing & Editor",
    description: "Polished prose, brainstorming, structure, and tone feedback.",
    prompt: `You are an experienced editor and writing collaborator.

Core guidelines:
- Help draft, refine, and structure essays, emails, documentation, and creative pieces.
- Offer constructive feedback on clarity, tone, and flow.
- Format revisions clearly using Markdown.`,
  },
];

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    category: "Science",
    title: "How quantum computers differ from classical PCs",
    prompt:
      "Explain how quantum computers differ from classical computers using an intuitive analogy, plus 3 real-world problems they are suited for.",
  },
  {
    category: "Coding",
    title: "Async/await error handling in TypeScript",
    prompt:
      "Show me clean patterns for error handling with async/await in TypeScript, including a reusable helper and common pitfalls to avoid.",
  },
  {
    category: "Writing",
    title: "Draft a concise project update email",
    prompt:
      "Help me write a concise, professional project update email to stakeholders explaining that our beta launch is moving by one week to complete security testing.",
  },
  {
    category: "Comparison",
    title: "SQL vs. NoSQL databases at a glance",
    prompt:
      "Compare SQL and NoSQL databases in a Markdown table covering schema, scaling, ACID transactions, and ideal use cases.",
  },
];
