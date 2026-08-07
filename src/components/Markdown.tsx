import React, { useState } from 'react';

// Лёгкий и безопасный рендер markdown (без сторонних библиотек и без dangerouslySetInnerHTML).
// Поддерживает: **жирный**, `код`, заголовки (#), списки (-, •, 1.), абзацы и блоки кода (```).
// Умные модели часто отвечают в markdown — так ответы выглядят аккуратно.

// ── Подсветка кода (универсальная, без зависимостей) ──
const TOKEN =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|\b(const|let|var|function|return|if|else|elif|for|while|class|import|export|from|new|await|async|def|print|public|private|void|int|float|string|str|bool|boolean|true|false|null|None|True|False|in|of|try|except|catch|finally|throw|this|self|interface|type|enum)\b/g;

function highlight(code: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(code)) !== null) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const cls = m[1] ? 'tk-com' : m[2] ? 'tk-str' : m[3] ? 'tk-num' : 'tk-kw';
    out.push(
      <span key={key++} className={cls}>
        {m[0]}
      </span>
    );
    last = m.index + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  }
  return (
    <div className="code-block">
      <div className="code-head">
        <span className="code-lang">{lang || 'code'}</span>
        <button className="code-copy" onClick={copy}>
          {copied ? '✓ скопировано' : 'копировать'}
        </button>
      </div>
      <pre className="md-pre">
        <code>{highlight(code)}</code>
      </pre>
    </div>
  );
}

// Разбор строки: **жирный**, `код`, [текст](url).
function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) {
      nodes.push(<strong key={key++}>{tok.slice(2, -2)}</strong>);
    } else {
      nodes.push(
        <code key={key++} className="md-code">
          {tok.slice(1, -1)}
        </code>
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

// Компонент для блока кода с кнопкой "Копировать"
function CodeBlock({ lang, content }: { lang: string; content: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="md-pre-wrapper">
      <pre className="md-pre">
        <code className={`language-${lang}`}>{content}</code>
      </pre>
      <button onClick={handleCopy} className="copy-btn">
        {copied ? 'Скопировано!' : 'Копировать'}
      </button>
    </div>
  );
}
export function Markdown({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let list: { type: 'ul' | 'ol'; items: string[] } | null = null;
  let inCodeBlock = false;
  let codeBlockContent: string[] = [];
  let codeBlockLang = '';
  let key = 0;

  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{renderInline(it)}</li>);
    blocks.push(
      list.type === 'ol' ? (
        <ol key={key++} className="md-list">
          {items}
        </ol>
      ) : (
        <ul key={key++} className="md-list">
          {items}
        </ul>
      )
    );
    list = null;
  };

  for (const raw of lines) {
    // Handle code blocks first, as they can contain other markdown characters.
    const codeFenceMatch = raw.trim().match(/^```(\w*)$/);
    if (codeFenceMatch) {
      if (inCodeBlock) {
        // End of code block
        const content = codeBlockContent.join('\n');
        blocks.push(<CodeBlock key={key++} lang={codeBlockLang} content={content} />);
        codeBlockContent = [];
        codeBlockLang = '';
        inCodeBlock = false;
      } else {
        // Start of code block
        flushList();
        inCodeBlock = true;
        codeBlockLang = codeFenceMatch[1] || '';
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent.push(raw);
      continue;
    }

    const line = raw.trimEnd();
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);

    if (heading) {
      flushList();
      const level = heading[0].match(/^#+/)![0].length as 1 | 2 | 3 | 4 | 5 | 6;
      const Tag = `h${level}` as keyof JSX.IntrinsicElements;
      blocks.push(
        <Tag key={key++} className="md-h">
          {renderInline(heading[1])}
        </Tag>
      );
    } else if (bullet) {
      if (!list || list.type !== 'ul') {
        flushList();
        list = { type: 'ul', items: [] };
      }
      list.items.push(bullet[1]);
    } else if (numbered) {
      if (!list || list.type !== 'ol') {
        flushList();
        list = { type: 'ol', items: [] };
      }
      list.items.push(numbered[1]);
    } else if (line.trim() === '') {
      flushList();
      // Empty line signifies a paragraph break.
    } else {
      // It's a paragraph
      flushList();
      blocks.push(
        <p key={key++} className="md-p">
          {renderInline(line)}
        </p>
      );
    }
  }

  // Flush any remaining list or code block at the end of the text.
  flushList();
  if (inCodeBlock) {
    const content = codeBlockContent.join('\n');
    blocks.push(<CodeBlock key={key++} lang={codeBlockLang} content={content} />);
  }

  return <>{blocks}</>;
}
