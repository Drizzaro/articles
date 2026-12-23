import React from 'react';

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  );
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(text.slice(lastIdx, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-on-surface">
          {raw.slice(2, -2)}
        </strong>
      );
    } else {
      tokens.push(
        <em key={key++} className="italic">
          {raw.slice(1, -1)}
        </em>
      );
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    tokens.push(text.slice(lastIdx));
  }
  return tokens;
}

export function ArticleBodyRenderer({ content }: { content: string }) {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="max-w-prose mx-auto flex flex-col gap-6">
      {blocks.map((block, index) => {
        if (block.startsWith('![')) {
          const match = block.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
          if (match && isSafeImageUrl(match[2])) {
            return (
              <figure key={index} className="my-2">
                <img
                  src={match[2].trim()}
                  alt={match[1] || 'Article visual'}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[16/9] object-cover rounded-sm border border-outline-variant"
                />
                {match[1] && (
                  <figcaption className="font-body text-xs text-on-surface-variant mt-2">
                    {match[1]}
                  </figcaption>
                )}
              </figure>
            );
          }
        }

        if (block.startsWith('## ')) {
          return (
            <h2
              key={index}
              className="font-headline text-2xl md:text-[28px] leading-[1.22] tracking-tight font-bold text-on-surface pt-4"
            >
              {block.slice(3)}
            </h2>
          );
        }

        if (block.startsWith('### ')) {
          return (
            <h3
              key={index}
              className="font-headline text-xl md:text-[22px] leading-[1.28] tracking-tight font-bold text-on-surface pt-2"
            >
              {block.slice(4)}
            </h3>
          );
        }

        if (block.startsWith('> ')) {
          const quoteText = block.replace(/^>\s?/, '');
          const dashSplit = quoteText.split(/\s+—\s+/);
          return (
            <blockquote
              key={index}
              className="border-t border-b border-outline-variant py-6 my-2 bg-background px-6"
            >
              <p className="font-headline text-xl md:text-[22px] leading-[1.35] font-bold text-on-surface text-pretty">
                {dashSplit[0]}
              </p>
              {dashSplit[1] && (
                <footer className="font-body text-xs text-on-surface-variant mt-3">
                  — {dashSplit[1]}
                </footer>
              )}
            </blockquote>
          );
        }

        return (
          <p
            key={index}
            className="font-body text-[17px] md:text-[18px] leading-[1.7] text-on-surface text-pretty"
          >
            {renderInlineFormatting(block)}
          </p>
        );
      })}
    </div>
  );
}
