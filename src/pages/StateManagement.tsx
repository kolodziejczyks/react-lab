import { createContext, useContext, useReducer, useState } from 'react';
import type { ReactNode } from 'react';
import { CodeBlock, DemoCard } from '../components/ui';

// ---------- useReducer demo ----------
interface Todo {
  id: number;
  text: string;
  done: boolean;
}

type TodoAction =
  | { type: 'ADD'; text: string }
  | { type: 'TOGGLE'; id: number }
  | { type: 'REMOVE'; id: number };

function todoReducer(state: Todo[], action: TodoAction): Todo[] {
  switch (action.type) {
    case 'ADD':
      return [...state, { id: Date.now(), text: action.text, done: false }];
    case 'TOGGLE':
      return state.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t));
    case 'REMOVE':
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
}

// ---------- Context demo ----------
interface ThemeContextValue {
  dark: boolean;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(true);
  return (
    <ThemeContext.Provider value={{ dark, toggle: () => setDark((d) => !d) }}>
      {children}
    </ThemeContext.Provider>
  );
}

function ThemedBox() {
  const ctx = useContext(ThemeContext);
  if (!ctx) return null;
  return (
    <div
      onClick={ctx.toggle}
      style={{
        padding: '1rem',
        borderRadius: '8px',
        cursor: 'pointer',
        background: ctx.dark ? '#020617' : '#e2e8f0',
        color: ctx.dark ? '#e2e8f0' : '#0f172a',
        border: '1px solid var(--border)',
      }}
    >
      Click to toggle theme — provided via Context, consumed anywhere in the tree.
      Current: <strong>{ctx.dark ? 'dark' : 'light'}</strong>
    </div>
  );
}

export default function StateManagement() {
  const [todos, dispatch] = useReducer(todoReducer, [
    { id: 1, text: 'Learn useReducer', done: true },
    { id: 2, text: 'Understand Context', done: false },
  ]);
  const [text, setText] = useState('');

  return (
    <div>
      <div className="page-header">
        <h2>State Management</h2>
        <p>
          From local component state to app-wide stores. The key skill is knowing when to use
          each approach and how data flows through a component tree.
        </p>
      </div>

      <section className="section">
        <h3>useState — Local State</h3>
        <p>
          The simplest tool. State updates are asynchronous — always use the updater function form
          when the next state depends on the previous one.
        </p>
        <CodeBlock
          code={`// ❌ Stale state risk
setCount(count + 1); // if called twice, may only increment once

// ✅ Correct: updater function
setCount(c => c + 1);

// State updates batch in React 18 — multiple setStates in one handler
// are applied in a single re-render`}
        />
      </section>

      <section className="section">
        <h3>useReducer — Complex State Logic</h3>
        <p>
          When state transitions become complex, a reducer centralizes all update logic in a pure
          function — easy to test and predict.
        </p>
        <CodeBlock
          code={`type Action =
  | { type: 'ADD'; text: string }
  | { type: 'TOGGLE'; id: number };

function reducer(state: Todo[], action: Action): Todo[] {
  switch (action.type) {
    case 'ADD':    return [...state, { id: Date.now(), text: action.text, done: false }];
    case 'TOGGLE': return state.map(t => t.id === action.id ? { ...t, done: !t.done } : t);
  }
}

const [todos, dispatch] = useReducer(reducer, initialTodos);`}
        />
        <DemoCard label="Todo list (useReducer)">
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <input
              className="input"
              placeholder="New todo…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && text) {
                  dispatch({ type: 'ADD', text });
                  setText('');
                }
              }}
            />
            <button
              className="btn"
              onClick={() => {
                if (text) {
                  dispatch({ type: 'ADD', text });
                  setText('');
                }
              }}
            >
              Add
            </button>
          </div>
          <ul style={{ listStyle: 'none' }}>
            {todos.map((todo) => (
              <li key={todo.id} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', cursor: 'pointer', flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={todo.done}
                    onChange={() => dispatch({ type: 'TOGGLE', id: todo.id })}
                  />
                  <span style={{ textDecoration: todo.done ? 'line-through' : 'none', color: todo.done ? 'var(--text-muted)' : 'var(--text)' }}>
                    {todo.text}
                  </span>
                </label>
                <button className="btn btn-secondary" style={{ padding: '0.2rem 0.6rem' }} onClick={() => dispatch({ type: 'REMOVE', id: todo.id })}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Context API — Sharing State Across the Tree</h3>
        <p>
          Context avoids prop drilling for deeply-shared values like theme, auth user, or locale.
          Pair it with <code>useReducer</code> for complex global state before reaching for a
          library like Redux or Zustand.
        </p>
        <CodeBlock
          code={`const ThemeContext = createContext<ThemeContextValue | null>(null);

function ThemeProvider({ children }) {
  const [dark, setDark] = useState(true);
  return (
    <ThemeContext.Provider value={{ dark, toggle: () => setDark(d => !d) }}>
      {children}
    </ThemeContext.Provider>
  );
}

// Anywhere in the tree:
const { dark, toggle } = useContext(ThemeContext);`}
        />
        <DemoCard label="Context theme toggle">
          <ThemeProvider>
            <ThemedBox />
          </ThemeProvider>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Lifting State Up & When to Use What</h3>
        <table className="table">
          <thead>
            <tr><th>Scenario</th><th>Tool</th></tr>
          </thead>
          <tbody>
            <tr><td>Local UI state (open/closed, input value)</td><td><code>useState</code></td></tr>
            <tr><td>Complex state transitions</td><td><code>useReducer</code></td></tr>
            <tr><td>Shared by a few components</td><td>Lift state to closest common parent</td></tr>
            <tr><td>App-wide (theme, auth, locale)</td><td>Context + <code>useReducer</code></td></tr>
            <tr><td>Server cache / async data</td><td>React Query / SWR</td></tr>
            <tr><td>Complex client state with time-travel, devtools</td><td>Redux / Zustand / Jotai</td></tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}
