"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function Markdown({ children }: { children: string }) {
  return (
    <div className="text-sm text-ink-secondary leading-relaxed space-y-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h1 className="text-xl font-bold text-ink-primary mt-4 mb-2">{children}</h1>,
          h2: ({ children }) => <h2 className="text-lg font-bold text-ink-primary mt-4 mb-2">{children}</h2>,
          h3: ({ children }) => <h3 className="text-base font-semibold text-ink-primary mt-3 mb-1.5">{children}</h3>,
          p: ({ children }) => <p className="text-ink-secondary">{children}</p>,
          strong: ({ children }) => <strong className="text-ink-primary font-semibold">{children}</strong>,
          em: ({ children }) => <em className="text-ink-secondary italic">{children}</em>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer" className="text-brand hover:underline">
              {children}
            </a>
          ),
          ul: ({ children }) => <ul className="list-disc list-outside pl-5 space-y-1 text-ink-secondary">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal list-outside pl-5 space-y-1 text-ink-secondary">{children}</ol>,
          li: ({ children }) => <li className="text-ink-secondary">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-brand pl-3 text-ink-muted italic">{children}</blockquote>
          ),
          hr: () => <hr className="border-border-hairline my-4" />,
          code: ({ className, children }) => {
            const isBlock = className?.includes("language-");
            return isBlock ? (
              <code className={`block bg-page border border-border-hairline rounded-md p-3 text-xs overflow-x-auto text-ink-secondary ${className}`}>
                {children}
              </code>
            ) : (
              <code className="bg-page border border-border-hairline rounded px-1.5 py-0.5 text-xs text-brand">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <pre className="my-2">{children}</pre>,
          table: ({ children }) => (
            <div className="overflow-x-auto my-3">
              <table className="w-full text-sm border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead>{children}</thead>,
          th: ({ children }) => (
            <th className="text-left py-2 px-3 border-b border-border-hairline text-ink-muted font-medium whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="py-2 px-3 border-b border-border-hairline/50 text-ink-secondary align-top">{children}</td>
          ),
          tr: ({ children }) => <tr>{children}</tr>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
