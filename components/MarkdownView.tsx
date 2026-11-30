'use client';

import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type MdProps = { node?: unknown };

/** react-markdown passes its AST node; strip it before spreading to the DOM. */
function clean<T extends MdProps>({ node, ...rest }: T): Omit<T, 'node'> {
  void node;
  return rest;
}

/**
 * Renders skill output as formatted markdown in the BlckBx design system:
 * Cormorant headings, Inter body, diamond bullets, hairline GFM tables.
 */
export function MarkdownView({ children }: { children: string }) {
  return (
    <div className="max-w-[72ch] text-[15px] leading-7 text-[#404040]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: (p) => <h2 className="heading-2 mb-3 mt-8 first:mt-0" {...clean(p)} />,
          h2: (p) => <h3 className="heading-3 mb-2 mt-7 first:mt-0" {...clean(p)} />,
          h3: (p) => (
            <h4
              className="mb-1.5 mt-5 text-[17px] font-semibold first:mt-0"
              style={{ fontFamily: 'var(--font-heading), serif', color: 'var(--ink)' }}
              {...clean(p)}
            />
          ),
          h4: (p) => <p className="pre-heading-sm mb-1.5 mt-4" {...clean(p)} />,
          p: (p) => <p className="mb-3 last:mb-0" {...clean(p)} />,
          ul: (p) => <ul className="diamond my-3 space-y-1" {...clean(p)} />,
          // Same size as the paragraphs (the shared bullet style is sized for marketing pages).
          li: (p) => <li className="compact !text-[15px] !leading-7" {...clean(p)} />,
          ol: (p) => <ol className="my-3 list-decimal space-y-1 pl-6" {...clean(p)} />,
          a: (p) => <a className="link [overflow-wrap:anywhere]" target="_blank" rel="noreferrer" {...clean(p)} />,
          img: (p) => (
            <Image
              src={String(p.src ?? '')}
              alt={String(p.alt ?? '')}
              width={1200}
              height={675}
              unoptimized
              className="my-5 h-auto max-w-full border border-[#e7e5e4]"
            />
          ),
          strong: (p) => <strong className="font-semibold text-[#171717]" {...clean(p)} />,
          em: (p) => <em className="text-[#404040]" {...clean(p)} />,
          blockquote: (p) => (
            <blockquote
              className="my-4 border-l-2 pl-4 text-[#696969] italic"
              style={{ borderColor: 'var(--taupe)' }}
              {...clean(p)}
            />
          ),
          hr: () => <hr className="my-7 border-t border-[#e7e5e4]" />,
          code: (p) =>
            /language-/.test(p.className ?? '') ? (
              <code {...clean(p)} />
            ) : (
              <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1 py-0.5 text-[13px]" {...clean(p)} />
            ),
          pre: (p) => (
            <pre
              // Scrolls sideways when lines are long, so it must be reachable by keyboard.
              tabIndex={0}
              className="my-4 overflow-x-auto border border-[#e7e5e4] bg-[#f7f5f2] p-4 text-[13px] leading-6"
              {...clean(p)}
            />
          ),
          table: (p) => (
            <div className="my-4 overflow-x-auto">
              {/* fit to the column: headers may wrap, cells break words, so wide
                  tables stay readable instead of clipping their last column */}
              <table className="w-full text-left text-sm" {...clean(p)} />
            </div>
          ),
          thead: (p) => <thead {...clean(p)} />,
          th: (p) => <th className="pre-heading-sm px-2 pb-1.5 align-bottom" {...clean(p)} />,
          td: (p) => <td className="break-words border-t border-[#e7e5e4] px-2 py-1.5 align-top" {...clean(p)} />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
