import { lazy, Suspense, useMemo, useState } from 'react';
import { CodeBlock, DemoCard } from '../components/ui';

// Lazy-loaded component — demonstrates code splitting
const HeavyChart = lazy(() =>
  new Promise<{ default: () => JSX.Element }>((resolve) =>
    setTimeout(
      () =>
        resolve({
          default: () => (
            <div
              style={{
                padding: '1rem',
                background: 'var(--code-bg)',
                borderRadius: '8px',
                fontFamily: 'monospace',
              }}
            >
              📊 HeavyChart component loaded on demand (code-split bundle)
            </div>
          ),
        }),
      800,
    ),
  ),
);

function expensiveComputation(n: number): number {
  let total = 0;
  for (let i = 0; i < n; i++) total += i % 7;
  return total;
}

export default function Performance() {
  const [count, setCount] = useState(0);
  const [showChart, setShowChart] = useState(false);
  const [calcInput, setCalcInput] = useState(100000);

  // useMemo: only recompute when calcInput changes
  const result = useMemo(() => expensiveComputation(calcInput), [calcInput]);

  return (
    <div>
      <div className="page-header">
        <h2>Performance</h2>
        <p>
          Production-grade code means understanding non-functional requirements: performance,
          scalability, security, and maintainability. Performance is the most hands-on of these.
        </p>
      </div>

      <section className="section">
        <h3>Core Web Vitals</h3>
        <table className="table">
          <thead>
            <tr><th>Metric</th><th>What it measures</th><th>Good threshold</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>LCP</strong> (Largest Contentful Paint)</td><td>Loading performance — when main content appears</td><td>≤ 2.5s</td></tr>
            <tr><td><strong>INP</strong> (Interaction to Next Paint)</td><td>Responsiveness — latency of user interactions</td><td>≤ 200ms</td></tr>
            <tr><td><strong>CLS</strong> (Cumulative Layout Shift)</td><td>Visual stability — unexpected layout shifts</td><td>≤ 0.1</td></tr>
          </tbody>
        </table>
      </section>

      <section className="section">
        <h3>Memoization: React.memo, useMemo, useCallback</h3>
        <CodeBlock
          code={`// React.memo — skip re-render if props are shallow-equal
const UserRow = React.memo(function UserRow({ user }) {
  return <div>{user.name}</div>;
});

// useMemo — cache expensive computation
const sorted = useMemo(() => sortUsers(users), [users]);

// useCallback — cache function identity (prevents child re-renders)
const handleClick = useCallback(() => {
  updateUser(id);
}, [id]);`}
        />
        <DemoCard label="useMemo in action">
          <p>
            Computation result for <strong>{calcInput.toLocaleString()}</strong> iterations:{' '}
            <strong>{result.toLocaleString()}</strong>
          </p>
          <input
            type="range"
            min={1000}
            max={5000000}
            step={1000}
            value={calcInput}
            onChange={(e) => setCalcInput(Number(e.target.value))}
            style={{ width: '100%' }}
            aria-label="Computation size"
          />
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Drag the slider — <code>useMemo</code> only recomputes when <code>calcInput</code>{' '}
            changes, not on unrelated re-renders (try clicking the counter below).
          </p>
          <button className="btn" style={{ marginTop: '0.5rem' }} onClick={() => setCount((c) => c + 1)}>
            Unrelated re-render (count: {count})
          </button>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Code Splitting &amp; Lazy Loading</h3>
        <p>
          <code>React.lazy</code> + dynamic <code>import()</code> splits your bundle so heavy
          components load only when needed — improving initial load time (LCP).
        </p>
        <CodeBlock
          code={`const HeavyChart = lazy(() => import('./HeavyChart'));

function Dashboard() {
  const [show, setShow] = useState(false);
  return (
    <>
      <button onClick={() => setShow(true)}>Show chart</button>
      {show && (
        <Suspense fallback={<Spinner />}>
          <HeavyChart />
        </Suspense>
      )}
    </>
  );
}`}
        />
        <DemoCard label="Lazy-loaded component">
          <button className="btn" onClick={() => setShowChart(true)} disabled={showChart}>
            {showChart ? 'Loaded ✓' : 'Load HeavyChart'}
          </button>
          {showChart && (
            <Suspense fallback={<p style={{ marginTop: '0.5rem', color: 'var(--warning)' }}>Loading chunk…</p>}>
              <div style={{ marginTop: '0.75rem' }}>
                <HeavyChart />
              </div>
            </Suspense>
          )}
        </DemoCard>
      </section>

      <section className="section">
        <h3>Other Performance Techniques</h3>
        <ul>
          <li><strong>Virtualization</strong> — render only visible rows of long lists (<code>react-window</code>, <code>@tanstack/react-virtual</code>)</li>
          <li><strong>Debounce/throttle</strong> — limit how often handlers fire (search inputs, scroll listeners)</li>
          <li><strong>Image optimization</strong> — modern formats (WebP/AVIF), responsive <code>srcset</code>, lazy loading</li>
          <li><strong>Avoid layout thrashing</strong> — batch DOM reads and writes</li>
          <li><strong>Tree shaking</strong> — import only what you use; check bundle size with <code>vite-bundle-visualizer</code></li>
          <li><strong>Web Workers</strong> — move heavy computation off the main thread</li>
        </ul>
        <CodeBlock
          title="Debounce example"
          code={`function debounce<F extends (...args: never[]) => void>(fn: F, delay: number) {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<F>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// Usage: search API only 300ms after user stops typing
const debouncedSearch = debounce((q: string) => searchApi(q), 300);`}
        />
      </section>

      <section className="section">
        <h3>Security Basics Every FE Dev Should Know</h3>
        <ul>
          <li><strong>XSS</strong> — never use <code>dangerouslySetInnerHTML</code> with user input; React escapes by default</li>
          <li><strong>CSRF</strong> — use SameSite cookies + CSRF tokens for state-changing requests</li>
          <li><strong>Store tokens safely</strong> — prefer HttpOnly cookies over localStorage for auth tokens</li>
          <li><strong>Validate all input</strong> — on the client for UX, always re-validate on the server</li>
          <li><strong>Content Security Policy</strong> — configure CSP headers to mitigate injection attacks</li>
        </ul>
      </section>
    </div>
  );
}
