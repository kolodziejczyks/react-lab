import { useState } from 'react';
import { CodeBlock, DemoCard } from '../components/ui';

export default function JavaScript() {
  const [count, setCount] = useState(0);

  // Closure demo
  function makeCounter() {
    let value = 0;
    return () => ++value;
  }
  const [counter] = useState(makeCounter);

  // Async / event loop demo
  const [asyncLog, setAsyncLog] = useState<string[]>([]);
  function runAsyncDemo() {
    const log: string[] = ['start (sync)'];
    setTimeout(() => {
      log.push('setTimeout callback (macrotask)');
      setAsyncLog([...log]);
    }, 0);
    Promise.resolve().then(() => {
      log.push('Promise.then (microtask)');
    });
    log.push('end (sync)');
    setAsyncLog([...log]);
  }

  return (
    <div>
      <div className="page-header">
        <h2>JavaScript (ES6+)</h2>
        <p>
          A solid JavaScript foundation is essential. These are the concepts that trip people
          up most: closures, the event loop, prototypes, and async patterns.
        </p>
      </div>

      <section className="section">
        <h3>Closures</h3>
        <p>
          A closure is a function that remembers variables from its outer scope even after the
          outer function has returned. Closures power data privacy, callbacks, and hooks like
          <code> useState</code>.
        </p>
        <CodeBlock
          title="closure.js"
          code={`function makeCounter() {
  let value = 0;          // private variable
  return () => ++value;   // closure over value
}

const counter = makeCounter();
counter(); // 1
counter(); // 2 — value persists between calls`}
        />
        <DemoCard label="Closure counter">
          <p>
            Counter value: <strong>{count}</strong>
          </p>
          <button className="btn" onClick={() => setCount(counter())}>
            Increment via closure
          </button>{' '}
          <button className="btn btn-secondary" onClick={() => setCount(0)}>
            Reset display
          </button>
          <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            The closure keeps its own internal state (separate from React state) — try both buttons.
          </p>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Event Loop: Microtasks vs Macrotasks</h3>
        <p>
          The event loop processes the call stack, then drains the <strong>microtask queue</strong>{' '}
          (promises, queueMicrotask) completely, then runs one <strong>macrotask</strong>{' '}
          (setTimeout, I/O) at a time. This ordering is a classic quiz question.
        </p>
        <CodeBlock
          title="event-loop.js"
          code={`console.log('start (sync)');

setTimeout(() => console.log('setTimeout (macrotask)'), 0);

Promise.resolve().then(() => console.log('Promise.then (microtask)'));

console.log('end (sync)');

// Output order:
// start (sync)
// end (sync)
// Promise.then (microtask)   ← microtasks run before macrotasks
// setTimeout (macrotask)`}
        />
        <DemoCard label="Event loop visualizer">
          <button className="btn" onClick={runAsyncDemo}>
            Run async demo
          </button>
          <ul style={{ marginTop: '0.75rem' }}>
            {asyncLog.map((entry, i) => (
              <li key={i} style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                {entry}
              </li>
            ))}
          </ul>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Destructuring, Spread & Rest</h3>
        <CodeBlock
          code={`// Object destructuring + defaults
const user = { name: 'Ada', age: 36 };
const { name, age = 18, city = 'Unknown' } = user;

// Array destructuring
const [first, ...rest] = [1, 2, 3, 4];

// Spread in objects (immutability pattern)
const updatedUser = { ...user, age: 37 };

// Rest params
function sum(...nums: number[]) {
  return nums.reduce((a, b) => a + b, 0);
}`}
        />
      </section>

      <section className="section">
        <h3>Array Methods Every FE Dev Must Know</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Method</th>
              <th>Returns</th>
              <th>Example use</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><code>map</code></td><td>New array</td><td>Transforming data for render</td></tr>
            <tr><td><code>filter</code></td><td>New array</td><td>Conditional lists</td></tr>
            <tr><td><code>reduce</code></td><td>Single value</td><td>Totals, grouping, building objects</td></tr>
            <tr><td><code>find</code></td><td>Element / undefined</td><td>Finding one item by id</td></tr>
            <tr><td><code>some</code> / <code>every</code></td><td>boolean</td><td>Validation, permission checks</td></tr>
            <tr><td><code>sort</code></td><td>Sorted array (mutates!)</td><td>Use <code>[...arr].sort()</code> to avoid mutation</td></tr>
          </tbody>
        </table>
      </section>

      <section className="section">
        <h3>Prototype & <code>this</code></h3>
        <p>
          JavaScript uses prototypal inheritance. <code>this</code> depends on how a function is
          called — a classic source of bugs.
        </p>
        <CodeBlock
          code={`// Prototypal inheritance
const animal = {
  speak() { return this.name + ' makes a sound'; },
};

const dog = Object.create(animal);
dog.name = 'Rex';
dog.speak(); // "Rex makes a sound"

// 'this' in arrow functions inherits from enclosing scope
const obj = {
  value: 42,
  getValue() {
    const arrow = () => this.value;   // lexical this
    return arrow();
  },
};`}
        />
      </section>
    </div>
  );
}
