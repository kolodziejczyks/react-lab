import type { ReactNode } from 'react';

interface CodeBlockProps {
  code: string;
  language?: string;
  title?: string;
}

export function CodeBlock({ code, title }: CodeBlockProps) {
  return (
    <div className="code-block">
      {title && (
        <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
          {title}
        </div>
      )}
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface DemoCardProps {
  label: string;
  children: ReactNode;
}

export function DemoCard({ label, children }: DemoCardProps) {
  return (
    <div className="demo-area">
      <div className="demo-label">{label}</div>
      {children}
    </div>
  );
}

interface BadgeProps {
  type: 'success' | 'warning' | 'error' | 'info';
  children: ReactNode;
}

export function Badge({ type, children }: BadgeProps) {
  return <span className={`badge badge-${type}`}>{children}</span>;
}
