"use client";

import React, { useState } from "react";

interface MarkdownRendererProps {
  content: string;
}

type BlockNode =
  | { type: "heading"; level: number; text: string }
  | { type: "code"; language: string; code: string }
  | { type: "blockquote"; lines: string[] }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "hr" }
  | { type: "paragraph"; lines: string[] };

function isSafeUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl, "https://example.com");
    if (rawUrl.startsWith("/")) return false;
    return (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = parseTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseBlocks(markdown: string): BlockNode[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block (supports unclosed fence during streaming)
    const fenceMatch = trimmed.match(/^```([^\s`]*)/);
    if (fenceMatch) {
      const language = fenceMatch[1] || "text";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) {
        i += 1;
      }
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    // Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // Unordered or ordered list
    const ulRegex = /^\s*[-*+]\s+(.+)$/;
    const olRegex = /^\s*\d+\.\s+(.+)$/;
    const ulMatch = line.match(ulRegex);
    const olMatch = line.match(olRegex);
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch);
      const items: string[] = [];
      const itemPattern = ordered ? olRegex : ulRegex;
      while (i < lines.length) {
        const current = lines[i];
        const match = current.match(itemPattern);
        if (match) {
          items.push(match[1]);
          i += 1;
        } else if (
          items.length > 0 &&
          /^\s{2,}\S/.test(current) &&
          !current.trim().startsWith("```")
        ) {
          items[items.length - 1] += ` ${current.trim()}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    // Paragraph (always consumes at least 1 line to guarantee termination)
    const paragraphLines: string[] = [];
    while (i < lines.length) {
      const current = lines[i];
      const curTrimmed = current.trim();
      if (
        paragraphLines.length > 0 &&
        (!curTrimmed ||
          curTrimmed.startsWith("```") ||
          /^(#{1,6})\s+(.+)$/.test(curTrimmed) ||
          /^(-{3,}|\*{3,}|_{3,})$/.test(curTrimmed) ||
          curTrimmed.startsWith(">") ||
          ulRegex.test(current) ||
          olRegex.test(current) ||
          (current.includes("|") &&
            i + 1 < lines.length &&
            isTableSeparator(lines[i + 1])))
      ) {
        break;
      }
      paragraphLines.push(current);
      i += 1;
    }
    blocks.push({ type: "paragraph", lines: paragraphLines });
  }

  return blocks;
}

const INLINE_PATTERN_SOURCE =
  "(`[^`]+`|\\[[^\\]]+\\]\\([^)]+\\)|\\*\\*\\*[^*]+\\*\\*\\*|\\*\\*[^*]+\\*\\*|__[^_]+__|~~[^~]+~~|\\*[^*\\n]+\\*|_[^_\\n]+_)";

function renderInline(
  text: string,
  keyPrefix: string,
  depth = 0
): React.ReactNode[] {
  if (!text || depth > 8) {
    return [text];
  }

  const nodes: React.ReactNode[] = [];
  const pattern = new RegExp(INLINE_PATTERN_SOURCE, "g");
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIndex = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-900 dark:bg-slate-800 dark:text-sky-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch && isSafeUrl(linkMatch[2].trim())) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2].trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-indigo-600 underline decoration-indigo-400/60 underline-offset-2 transition-colors hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            {renderInline(linkMatch[1], `${key}-link`, depth + 1)}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith("***") && token.endsWith("***")) {
      nodes.push(
        <strong key={key} className="font-semibold italic">
          {renderInline(token.slice(3, -3), `${key}-bi`, depth + 1)}
        </strong>
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-950 dark:text-white">
          {renderInline(token.slice(2, -2), `${key}-b`, depth + 1)}
        </strong>
      );
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      nodes.push(
        <del key={key} className="opacity-75">
          {renderInline(token.slice(2, -2), `${key}-s`, depth + 1)}
        </del>
      );
    } else if (
      (token.startsWith("*") && token.endsWith("*")) ||
      (token.startsWith("_") && token.endsWith("_"))
    ) {
      nodes.push(
        <em key={key} className="italic">
          {renderInline(token.slice(1, -1), `${key}-i`, depth + 1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-slate-100 shadow-sm dark:border-slate-800">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-1.5 text-xs text-slate-400">
        <span className="font-mono lowercase tracking-wide">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded px-2 py-0.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const blocks = parseBlocks(content);

  return (
    <div className="space-y-2.5 text-[15px] leading-relaxed break-words">
      {blocks.map((block, idx) => {
        const key = `block-${idx}`;

        switch (block.type) {
          case "heading": {
            const headingClasses: Record<number, string> = {
              1: "mt-4 mb-1 text-xl font-bold tracking-tight text-slate-950 dark:text-white",
              2: "mt-3.5 mb-1 text-lg font-semibold tracking-tight text-slate-950 dark:text-white",
              3: "mt-3 mb-0.5 text-base font-semibold text-slate-900 dark:text-slate-100",
              4: "mt-2.5 text-sm font-semibold uppercase tracking-wide text-slate-800 dark:text-slate-200",
              5: "mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200",
              6: "mt-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300",
            };
            return (
              <div key={key} className={headingClasses[block.level]}>
                {renderInline(block.text, key)}
              </div>
            );
          }

          case "code":
            return (
              <CodeBlock key={key} language={block.language} code={block.code} />
            );

          case "blockquote":
            return (
              <blockquote
                key={key}
                className="border-l-3 border-indigo-500/70 bg-slate-100/70 py-1.5 pl-3.5 pr-2 text-slate-700 italic dark:bg-slate-800/50 dark:text-slate-300"
              >
                {block.lines.map((line, lIdx) => (
                  <p key={`${key}-q-${lIdx}`}>{renderInline(line, `${key}-q-${lIdx}`)}</p>
                ))}
              </blockquote>
            );

          case "list":
            if (block.ordered) {
              return (
                <ol key={key} className="ml-5 list-decimal space-y-1.5 marker:font-medium marker:text-slate-500">
                  {block.items.map((item, itemIdx) => (
                    <li key={`${key}-ol-${itemIdx}`} className="pl-1">
                      {renderInline(item, `${key}-ol-${itemIdx}`)}
                    </li>
                  ))}
                </ol>
              );
            }
            return (
              <ul key={key} className="ml-5 list-disc space-y-1.5 marker:text-indigo-500">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-ul-${itemIdx}`} className="pl-1">
                    {renderInline(item, `${key}-ul-${itemIdx}`)}
                  </li>
                ))}
              </ul>
            );

          case "table":
            return (
              <div
                key={key}
                className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"
              >
                <table className="min-w-full border-collapse text-left text-sm">
                  <thead className="bg-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:bg-slate-800/90 dark:text-slate-200">
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={`${key}-th-${hIdx}`}
                          className="border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-700"
                        >
                          {renderInline(header, `${key}-th-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={`${key}-tr-${rIdx}`}
                        className="odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900/40 dark:even:bg-slate-900/80"
                      >
                        {block.headers.map((_, cIdx) => (
                          <td key={`${key}-td-${rIdx}-${cIdx}`} className="px-3.5 py-2">
                            {renderInline(row[cIdx] ?? "", `${key}-td-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case "hr":
            return (
              <hr
                key={key}
                className="my-3 border-t border-slate-200 dark:border-slate-800"
              />
            );

          case "paragraph":
            return (
              <p key={key}>
                {block.lines.map((line, lIdx) => (
                  <React.Fragment key={`${key}-p-${lIdx}`}>
                    {lIdx > 0 && <br />}
                    {renderInline(line, `${key}-p-${lIdx}`)}
                  </React.Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}
