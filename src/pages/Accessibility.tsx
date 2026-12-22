import { useState } from 'react';
import { CodeBlock, DemoCard } from '../components/ui';

export default function Accessibility() {
  const [tab, setTab] = useState(0);
  const tabs = ['Profile', 'Settings', 'Notifications'];

  return (
    <div>
      <div className="page-header">
        <h2>Web Accessibility (a11y / WCAG)</h2>
        <p>
          The role explicitly requires knowledge of accessibility best practices and building
          inclusive interfaces. WCAG defines four principles: <strong>Perceivable, Operable,
          Understandable, Robust</strong> (POUR).
        </p>
      </div>

      <section className="section">
        <h3>Semantic HTML is the Foundation</h3>
        <p>
          The first rule of a11y: use the right HTML element. A native{' '}
          <code>&lt;button&gt;</code> is focusable, keyboard-activatable, and announced correctly by
          screen readers — a <code>&lt;div onClick&gt;</code> is none of these.
        </p>
        <CodeBlock
          code={`<!-- ❌ Inaccessible -->
<div onClick={handleClick}>Save</div>

<!-- ✅ Accessible -->
<button onClick={handleClick}>Save</button>`}
        />
      </section>

      <section className="section">
        <h3>ARIA — When HTML Isn't Enough</h3>
        <p>Use ARIA to fill gaps, but never override native semantics unnecessarily.</p>
        <table className="table">
          <thead>
            <tr><th>Attribute</th><th>Purpose</th><th>Example</th></tr>
          </thead>
          <tbody>
            <tr><td><code>aria-label</code></td><td>Accessible name when no visible text</td><td><code>&lt;button aria-label="Close"&gt;✕&lt;/button&gt;</code></td></tr>
            <tr><td><code>aria-labelledby</code></td><td>Reference another element for the name</td><td><code>aria-labelledby="title-id"</code></td></tr>
            <tr><td><code>aria-describedby</code></td><td>Reference additional description</td><td>Link error text to input</td></tr>
            <tr><td><code>aria-expanded</code></td><td>Toggle state of collapsible</td><td>Dropdown/menu button</td></tr>
            <tr><td><code>aria-hidden</code></td><td>Hide from screen readers</td><td>Decorative icons</td></tr>
            <tr><td><code>role</code></td><td>Explicit widget role</td><td><code>role="tab"</code>, <code>role="dialog"</code></td></tr>
            <tr><td><code>aria-live</code></td><td>Announce dynamic content changes</td><td>Toast notifications, search results</td></tr>
          </tbody>
        </table>
      </section>

      <section className="section">
        <h3>Keyboard Navigation</h3>
        <p>
          All interactive functionality must be reachable and operable via keyboard alone. Never
          remove focus outlines without providing a replacement.
        </p>
        <CodeBlock
          code={`/* Never do this without a replacement: */
/* * { outline: none; } */

/* Provide a visible, custom focus style instead: */
.btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}`}
        />
        <DemoCard label="Accessible tabs (keyboard + ARIA)">
          <div role="tablist" aria-label="Account sections" style={{ display: 'flex', gap: '0.25rem' }}>
            {tabs.map((label, i) => (
              <button
                key={label}
                role="tab"
                aria-selected={tab === i}
                aria-controls={`panel-${i}`}
                id={`tab-${i}`}
                className="btn"
                style={{
                  background: tab === i ? 'var(--accent)' : 'var(--bg-hover)',
                  color: tab === i ? 'var(--bg)' : 'var(--text)',
                }}
                onClick={() => setTab(i)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') setTab((tab + 1) % tabs.length);
                  if (e.key === 'ArrowLeft') setTab((tab - 1 + tabs.length) % tabs.length);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            style={{ marginTop: '0.75rem', padding: '1rem', background: 'var(--code-bg)', borderRadius: '8px' }}
          >
            Content of <strong>{tabs[tab]}</strong> panel. Use ← → arrow keys to switch tabs.
          </div>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Forms &amp; Labels</h3>
        <CodeBlock
          code={`<!-- ❌ Placeholder-only label -->
<input type="email" placeholder="Email" />

<!-- ✅ Proper label association -->
<label htmlFor="email">Email address</label>
<input id="email" type="email" required aria-describedby="email-error" />
<p id="email-error" role="alert">Please enter a valid email</p>

<!-- Checkbox with label -->
<input type="checkbox" id="news" />
<label htmlFor="news">Subscribe to newsletter</label>`}
        />
      </section>

      <section className="section">
        <h3>Color Contrast (WCAG AA)</h3>
        <table className="table">
          <thead>
            <tr><th>Text size</th><th>Minimum contrast ratio</th></tr>
          </thead>
          <tbody>
            <tr><td>Normal text (&lt; 18pt / 14pt bold)</td><td><strong>4.5 : 1</strong></td></tr>
            <tr><td>Large text (≥ 18pt / 14pt bold)</td><td><strong>3 : 1</strong></td></tr>
            <tr><td>UI components &amp; graphical objects</td><td><strong>3 : 1</strong></td></tr>
          </tbody>
        </table>
        <p>Never convey information by color alone — pair it with icons, text, or patterns.</p>
      </section>
    </div>
  );
}
