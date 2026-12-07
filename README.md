# Nova AI — General-Purpose AI Chatbot

A responsive, general-purpose AI chatbot built with **Next.js (App Router)**, **React**, **Tailwind CSS**, and the **Google Gemini API** (`@google/genai`).

## Features

- **General-Purpose Q&A:** Handles questions across coding, science, writing, comparisons, and everyday reasoning, with clickable starter prompts.
- **Google Gemini API Integration:** Server-side integration via `/api/chat` using the official `@google/genai` SDK (`gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.7-flash`, `gemini-3.8-flash`).
- **Real-Time Streaming:** Streams model tokens incrementally to the UI with a stop-generation button (`AbortController`) and animated thinking indicator.
- **Conversation History:** Maintains multi-turn context within the active chat session so follow-up questions remember earlier messages.
- **System Prompt & Personas:** Uses a structured default system prompt (`systemInstruction`) to define assistant behavior, plus an in-app modal to inspect, customize, or switch persona presets (*General Assistant*, *Code Mentor*, *Concise Explainer*, *Writing & Editor*).
- **Markdown Rendering:** Displays responses with headings, bold/italic text, lists, blockquotes, tables, links, and fenced code blocks with language labels and copy buttons.
- **Error Handling & Loading States:** Gracefully handles missing/invalid API keys, rate limits, network failures, and validation errors with inline retry support.
- **Secure Environment Variables:** Keeps `GEMINI_API_KEY` strictly on the server via `.env.local` (never exposed to browser code).
- **Responsive UI & Theme Toggle:** Mobile-friendly layout with Light and Dark mode support.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + TypeScript
- **UI:** React 19 + Tailwind CSS v4
- **AI Provider SDK:** `@google/genai` (Google Gemini)

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and add your Google Gemini API key (available from [Google AI Studio](https://aistudio.google.com/apikey)):

```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

> **Security Note:** `.env.local` is ignored by Git (see `.gitignore`) so your API key is never committed.

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Production Build & Lint

```bash
npm run lint
npm run build
npm run start
```

## Project Structure

```text
src/
├── app/
│   ├── api/chat/route.ts       # Server-side Gemini API route (GET status, POST streaming chat)
│   ├── globals.css             # Tailwind CSS v4 config & dark mode variant
│   ├── layout.tsx              # Root HTML layout & metadata
│   └── page.tsx                # Main page rendering ChatInterface
├── components/
│   ├── ChatInterface.tsx       # Chat layout, conversation memory, streaming & error state
│   ├── ChatMessageBubble.tsx   # User/assistant message bubbles, copy & retry actions
│   ├── Icons.tsx               # Inline SVG icon components
│   ├── MarkdownRenderer.tsx    # Safe Markdown parser & code block copy UI
│   └── SystemPromptModal.tsx   # System prompt editor & persona presets
└── lib/
    ├── prompts.ts              # Default system prompt, presets, models & starter prompts
    └── types.ts                # Shared TypeScript interfaces
```

## Screenshots

### Welcome Screen (Light Mode)
![Welcome Screen Light Mode](./screenshots/01-welcome-light.png)

### System Prompt & Persona Modal
![System Prompt Modal](./screenshots/02-system-prompt-modal.png)

### Live Multi-Turn Chat & Markdown Formatting (Dark Mode)
![Live Chat Dark Mode](./screenshots/03-live-chat-dark.png)

### Mobile Responsive View
![Mobile Responsive View](./screenshots/04-mobile-responsive.png)
