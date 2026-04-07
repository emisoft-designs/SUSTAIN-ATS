// components/markdown-renderer.tsx
'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code({ className, children, node, ...props }) {
          const match = /language-(\w+)/.exec(className || '')
          // In react-markdown v9+ there is no `inline` prop.
          // A code block always has a language class when fenced; inline code
          // never does, so using `match` as the discriminator is equivalent.
          return match ? (
            <SyntaxHighlighter
              style={vscDarkPlus as any}
              language={match[1]}
              PreTag="div"
            >
              {String(children).replace(/\n$/, '')}
            </SyntaxHighlighter>
          ) : (
            <code className="bg-muted px-1 py-0.5 rounded text-sm" {...props}>
              {children}
            </code>
          )
        },

        p({ children }) {
          return <p className="mb-2 leading-relaxed">{children}</p>
        },

        ul({ children }) {
          return <ul className="list-disc ml-4 space-y-1">{children}</ul>
        },

        ol({ children }) {
          return <ol className="list-decimal ml-4 space-y-1">{children}</ol>
        },

        h1({ children }) {
          return <h1 className="text-lg font-semibold mb-2">{children}</h1>
        },

        h2({ children }) {
          return <h2 className="text-md font-semibold mb-2">{children}</h2>
        },

        strong({ children }) {
          return <strong className="font-semibold">{children}</strong>
        },
      }}
    >
      {content}
    </ReactMarkdown>
  )
}