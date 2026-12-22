/**
 * Safe Pure-React Markdown Renderer for GitHub Release Notes.
 * Renders headings, bold, inline code, lists, and HTTPS links without raw HTML injection.
 */

import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold text-[var(--jp-text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={match.index}
          className="font-mono-tabular rounded bg-white/10 px-1.5 py-0.5 text-[12px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/);
      if (m) {
        parts.push(
          <a
            key={match.index}
            href={m[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-white/30 underline-offset-2 hover:text-white"
          >
            {m[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function SafeMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={`ul-${keyPrefix}`} className="my-2 list-disc space-y-1 pl-5 text-sm text-[var(--jp-text-secondary)]">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(String(idx));
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2).trim());
      return;
    }
    flushList(String(idx));
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={idx} className="mt-3 text-sm font-semibold text-[var(--jp-text-primary)]">
          {renderInline(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      elements.push(
        <h3 key={idx} className="mt-4 text-base font-semibold text-[var(--jp-text-primary)]">
          {renderInline(line.slice(3))}
        </h3>
      );
    } else if (line.startsWith('# ')) {
      elements.push(
        <h2 key={idx} className="mt-4 text-lg font-semibold text-[var(--jp-text-primary)]">
          {renderInline(line.slice(2))}
        </h2>
      );
    } else {
      elements.push(
        <p key={idx} className="my-1.5 text-sm leading-relaxed text-[var(--jp-text-secondary)]">
          {renderInline(line)}
        </p>
      );
    }
  });

  flushList('end');
  return <div className="space-y-1">{elements}</div>;
}
