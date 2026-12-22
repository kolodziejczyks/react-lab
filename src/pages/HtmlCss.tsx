import { useState } from 'react';
import { CodeBlock, DemoCard } from '../components/ui';

export default function HtmlCss() {
  const [cols, setCols] = useState(3);

  return (
    <div>
      <div className="page-header">
        <h2>HTML &amp; CSS</h2>
        <p>
          The role requires practical knowledge of semantic HTML, responsive design, design system
          principles, and utility-first (atomic) CSS. Layout mastery — flexbox and grid — is
          essential.
        </p>
      </div>

      <section className="section">
        <h3>Semantic HTML</h3>
        <p>
          Semantic elements give meaning to content, improve accessibility, and help SEO. Always
          prefer <code>&lt;button&gt;</code> over <code>&lt;div onClick&gt;</code>, and use proper
          heading hierarchy.
        </p>
        <CodeBlock
          code={`<!-- ❌ Non-semantic -->
<div class="header">
  <div class="nav">...</div>
</div>
<div class="content">
  <div class="article">
    <div class="title">Hello</div>
</div>
</div>

<!-- ✅ Semantic -->
<header>
  <nav aria-label="Main">...</nav>
</header>
<main>
  <article>
    <h1>Hello</h1>
  </article>
</main>`}
        />
      </section>

      <section className="section">
        <h3>Flexbox</h3>
        <p>
          Flexbox is for one-dimensional layouts: rows or columns. Common deep-dive topics:
          <code> justify-content</code> (main axis) vs <code>align-items</code> (cross axis),
          and <code>flex: 1</code> shorthand.
        </p>
        <CodeBlock
          code={`.container {
  display: flex;
  justify-content: space-between; /* main axis */
  align-items: center;            /* cross axis */
  gap: 1rem;
}

.item { flex: 1; } /* grow, shrink, basis — shorthand for flex: 1 1 0%`}
        />
      </section>

      <section className="section">
        <h3>CSS Grid</h3>
        <p>
          Grid is for two-dimensional layouts. <code>grid-template-columns: repeat(auto-fill, minmax(200px, 1fr))</code>{' '}
          creates a responsive grid without media queries.
        </p>
        <CodeBlock
          code={`.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;
}

/* Explicit columns: */
.layout {
  display: grid;
  grid-template-columns: 250px 1fr; /* sidebar + content */
  grid-template-rows: auto 1fr auto;
}`}
        />
        <DemoCard label="Responsive grid playground">
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>
            Columns: {cols}
            <input
              type="range"
              min={1}
              max={6}
              value={cols}
              onChange={(e) => setCols(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Number of grid columns"
            />
          </label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, 1fr)`,
              gap: '0.5rem',
            }}
          >
            {Array.from({ length: cols * 2 }, (_, i) => (
              <div
                key={i}
                style={{
                  background: 'var(--accent)',
                  color: 'var(--bg)',
                  padding: '1rem',
                  borderRadius: '6px',
                  textAlign: 'center',
                  fontWeight: 600,
                }}
              >
                {i + 1}
              </div>
            ))}
          </div>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Responsive Design</h3>
        <p>
          Mobile-first approach: base styles for small screens, then enhance with
          <code> min-width</code> media queries. Use relative units (<code>rem</code>, <code>%</code>,{' '}
          <code>fr</code>) and avoid fixed pixel widths for layout.
        </p>
        <CodeBlock
          code={`/* Mobile-first */
.card { padding: 1rem; }

/* Tablet and up */
@media (min-width: 768px) {
  .card { padding: 1.5rem; }
}

/* Desktop and up */
@media (min-width: 1024px) {
  .card { padding: 2rem; }
}

/* Modern responsive without media queries */
.responsive-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr));
  gap: 1rem;
}`}
        />
      </section>

      <section className="section">
        <h3>Utility-First / Atomic CSS</h3>
        <p>
          Utility-first CSS (e.g. Tailwind, Atomic CSS) is common in modern codebases. The idea:
          small, single-purpose classes composed in markup instead of large component stylesheets.
        </p>
        <CodeBlock
          title="Tailwind-style utility classes"
          code={`<!-- Instead of writing custom CSS: -->
<button class="px-4 py-2 bg-blue-500 text-white rounded font-semibold hover:bg-blue-600">
  Click me
</button>

/* Equivalent custom CSS would be ~6 rules — utilities compose them inline */`}
        />
        <DemoCard label="Utility-class style button">
          <button
            className="btn"
            style={{ marginRight: '0.5rem' }}
          >
            Primary
          </button>
          <button className="btn btn-secondary">Secondary</button>
          <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Each class does one thing — compose them like utility blocks.
          </p>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Design System Principles</h3>
        <ul>
          <li><strong>Design tokens</strong> — shared variables for colors, spacing, typography (CSS custom properties)</li>
          <li><strong>Component API consistency</strong> — same props patterns across components</li>
          <li><strong>Composition over configuration</strong> — small components composed into complex UIs</li>
          <li><strong>Accessibility by default</strong> — every component meets WCAG from the start</li>
        </ul>
        <CodeBlock
          code={`/* Design tokens as CSS custom properties */
:root {
  --color-primary: #38bdf8;
  --color-surface: #1e293b;
  --spacing-unit: 0.25rem;
  --radius-md: 8px;
}

.button {
  background: var(--color-primary);
  padding: calc(var(--spacing-unit) * 2) calc(var(--spacing-unit) * 4);
  border-radius: var(--radius-md);
}`}
        />
      </section>
    </div>
  );
}
