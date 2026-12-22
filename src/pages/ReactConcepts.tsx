import { useEffect, useMemo, useRef, useState } from 'react';
import { CodeBlock, DemoCard } from '../components/ui';

export default function ReactConcepts() {
  const [renderCount, setRenderCount] = useState(0);
  const prevRenderCount = useRef(0);

  useEffect(() => {
    prevRenderCount.current = renderCount;
  }, [renderCount]);

  const expensiveValue = useMemo(() => {
    let total = 0;
    for (let i = 0; i < 1_000_000; i++) total += i;
    return total;
  }, []);

  return (
    <div>
      <div className="page-header">
        <h2>React Core Concepts</h2>
        <p>
          React reconciliation, rendering strategies (SSR, hydration), and hooks are core
          concepts every React developer should understand deeply.
        </p>
      </div>

      <section className="section">
        <h3>Hooks Rules & Lifecycle</h3>
        <p>
          Hooks must be called at the top level — never inside conditions, loops, or nested
          functions. <code>useEffect</code> runs after render; its cleanup runs before the next
          effect or on unmount.
        </p>
        <CodeBlock
          code={`// ❌ Wrong: conditional hook
// if (condition) { useState(0); }

// ✅ Correct: unconditional, top-level
function Counter() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    document.title = \`Count: \${count}\`;
    return () => { document.title = 'App'; }; // cleanup
  }, [count]); // re-runs when count changes

  return <button onClick={() => setCount(c => c + 1)}>{count}</button>;
}`}
        />
        <DemoCard label="Effect lifecycle">
          <p>
            This component has mounted <strong>{renderCount}</strong> times (StrictMode double-invokes
            effects in dev, so the number may jump by 2).
          </p>
          <button className="btn" onClick={() => setRenderCount((c) => c + 1)}>
            Force re-render
          </button>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Reconciliation & Keys</h3>
        <p>
          React rebuilds the UI by diffing the virtual DOM. Keys help React identify which items
          changed, were added, or removed — always use stable, unique IDs as keys, never array
          indexes for dynamic lists.
        </p>
        <CodeBlock
          code={`// ❌ Bad: index as key — breaks when list reorders
{items.map((item, index) => <Row key={index} item={item} />)}

// ✅ Good: stable unique id
{items.map((item) => <Row key={item.id} item={item} />)}`}
        />
      </section>

      <section className="section">
        <h3>useMemo & useRef</h3>
        <p>
          <code>useMemo</code> caches expensive computations between renders.
          <code> useRef</code> holds mutable values that don't trigger re-renders (previous values,
          DOM references, timers).
        </p>
        <CodeBlock
          code={`const expensiveValue = useMemo(() => computeExpensive(data), [data]);

const prevCount = useRef(0);
useEffect(() => {
  console.log('Previous count:', prevCount.current);
  prevCount.current = count;
}, [count]);`}
        />
        <DemoCard label="useMemo cache">
          <p>
            Expensive computation result (cached): <strong>{expensiveValue.toLocaleString()}</strong>
          </p>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            The loop runs once thanks to <code>useMemo</code> with an empty dependency array.
          </p>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Rendering Strategies: CSR vs SSR vs SSG</h3>
        <table className="table">
          <thead>
            <tr><th>Strategy</th><th>How it works</th><th>Best for</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>CSR</strong></td>
              <td>Browser downloads JS, renders everything client-side</td>
              <td>Dashboards, authenticated apps</td>
            </tr>
            <tr>
              <td><strong>SSR</strong></td>
              <td>Server renders HTML per request, then <strong>hydration</strong> attaches interactivity</td>
              <td>Content-heavy pages, SEO-critical pages</td>
            </tr>
            <tr>
              <td><strong>SSG</strong></td>
              <td>HTML generated at build time, served as static files</td>
              <td>Blogs, marketing pages</td>
            </tr>
          </tbody>
        </table>
        <p>
          <strong>Hydration</strong> is the process where React takes the server-rendered HTML and
          attaches event listeners so the page becomes interactive. Mismatch between server and
          client HTML causes hydration errors.
        </p>
        <CodeBlock
          title="Hydration mismatch example"
          code={`// Server renders: <p>Hello</p>
// Client (different!) renders: <p>Hello!</p>
// → React hydration error: "Text content does not match"

// Fix: render only after mount
 const [mounted, setMounted] = useState(false);
 useEffect(() => setMounted(true), []);
 if (!mounted) return <p>Hello</p>;`}
        />
      </section>

      <section className="section">
        <h3>Controlled vs Uncontrolled Components</h3>
        <CodeBlock
          code={`// Controlled: React state is the source of truth
<input value={name} onChange={e => setName(e.target.value)} />

// Uncontrolled: DOM holds the value, read via ref
 const inputRef = useRef<HTMLInputElement>(null);
<input ref={inputRef} defaultValue="Ada" />
console.log(inputRef.current?.value);`}
        />
      </section>
    </div>
  );
}
