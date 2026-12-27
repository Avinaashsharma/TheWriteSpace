import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';

const MarkdownPreview = ({ content = '' }) => (
  <div className="markdown-body">
    <ReactMarkdown
      components={{
        pre({ children }) {
          const codeEl = Array.isArray(children) ? children[0] : children;
          const className = codeEl?.props?.className || '';
          const match = /language-([a-zA-Z0-9_-]+)/.exec(className);
          const codeText = String(codeEl?.props?.children ?? '').replace(/\n$/, '');

          return (
            <div className="md-code-block">
              <div className="md-code-header">
                <span className="md-code-lang">{match ? match[1] : 'code'}</span>
              </div>
              <SyntaxHighlighter
                style={oneDark}
                language={match ? match[1] : 'text'}
                PreTag="div"
                customStyle={{
                  margin: 0,
                  borderRadius: 0,
                  padding: '1rem 1.25rem',
                  fontSize: '0.8875rem',
                  lineHeight: '1.65',
                }}
              >
                {codeText}
              </SyntaxHighlighter>
            </div>
          );
        },
        code({ node: _node, className, children, ...props }) {
          return (
            <code className={`md-inline-code ${className || ''}`.trim()} {...props}>
              {children}
            </code>
          );
        },
        a({ node: _node, href, children, ...props }) {
          const isExternal = typeof href === 'string' && /^https?:\/\//i.test(href);
          return (
            <a
              href={href}
              {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              {...props}
            >
              {children}
            </a>
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
  </div>
);

export default MarkdownPreview;
