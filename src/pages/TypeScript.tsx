import { useState } from 'react';
import { CodeBlock, DemoCard } from '../components/ui';

interface User {
  id: number;
  name: string;
  email: string;
}

export default function TypeScript() {
  const [users, setUsers] = useState<User[]>([
    { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
    { id: 2, name: 'Grace Hopper', email: 'grace@example.com' },
  ]);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');

  function addUser() {
    if (!newName || !newEmail) return;
    setUsers((prev) => [...prev, { id: Date.now(), name: newName, email: newEmail }]);
    setNewName('');
    setNewEmail('');
  }

  return (
    <div>
      <div className="page-header">
        <h2>TypeScript</h2>
        <p>
          The type system is the heart of TypeScript: structural typing, generics, utility
          types, union/intersection types, and narrowing.
        </p>
      </div>

      <section className="section">
        <h3>Basic Types & Interfaces</h3>
        <CodeBlock
          title="types.ts"
          code={`// Primitive types
const name: string = 'Ada';
const age: number = 36;
const isAdmin: boolean = false;

// Interfaces describe object shapes
interface User {
  id: number;
  name: string;
  email: string;
  age?: number;        // optional property
  readonly createdAt: Date;  // cannot be reassigned
}

// Type aliases for unions
const status: Status = 'loading';
type Status = 'idle' | 'loading' | 'success' | 'error';`}
        />
      </section>

      <section className="section">
        <h3>Generics</h3>
        <p>Generics let you write reusable, type-safe code — the basis of typed APIs and hooks.</p>
        <CodeBlock
          code={`// Generic function
function first<T>(arr: T[]): T | undefined {
  return arr[0];
}
first<number>([1, 2, 3]); // number | undefined
first(['a', 'b']);         // string | undefined (inferred)

// Generic interface
interface ApiResponse<T> {
  data: T;
  status: number;
  error?: string;
}

const response: ApiResponse<User[]> = { data: users, status: 200 };`}
        />
      </section>

      <section className="section">
        <h3>Utility Types</h3>
        <table className="table">
          <thead>
            <tr><th>Type</th><th>What it does</th><th>Example</th></tr>
          </thead>
          <tbody>
            <tr><td><code>Partial&lt;T&gt;</code></td><td>All props optional</td><td>Update forms, patch APIs</td></tr>
            <tr><td><code>Required&lt;T&gt;</code></td><td>All props required</td><td>Form validation results</td></tr>
            <tr><td><code>Pick&lt;T, K&gt;</code></td><td>Subset of props</td><td>Public user view</td></tr>
            <tr><td><code>Omit&lt;T, K&gt;</code></td><td>Exclude props</td><td>Create DTO without id</td></tr>
            <tr><td><code>Record&lt;K, V&gt;</code></td><td>Dictionary type</td><td><code>Record&lt;string, User&gt;</code></td></tr>
            <tr><td><code>ReturnType&lt;F&gt;</code></td><td>Function return type</td><td>Infer API client types</td></tr>
          </tbody>
        </table>
        <CodeBlock
          code={`type UserPreview = Pick<User, 'id' | 'name'>;
type NewUser = Omit<User, 'id' | 'createdAt'>;
type UserPatch = Partial<User>;
type UsersById = Record<number, User>;`}
        />
      </section>

      <section className="section">
        <h3>Type Narrowing</h3>
        <CodeBlock
          code={`function formatId(id: string | number): string {
  if (typeof id === 'string') {
    return id.toUpperCase();   // narrowed to string
  }
  return id.toString();        // narrowed to number
}

// Discriminated unions
type Result =
  | { status: 'success'; data: User[] }
  | { status: 'error'; message: string };

function handle(result: Result) {
  if (result.status === 'success') {
    console.log(result.data);   // TypeScript knows data exists
  } else {
    console.log(result.message);
  }
}`}
        />
      </section>

      <section className="section">
        <h3>Live Demo: Typed Form</h3>
        <DemoCard label="Typed React state">
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              className="input"
              placeholder="Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <input
              className="input"
              placeholder="Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <button className="btn" onClick={addUser}>Add user</button>
          </div>
          <table className="table" style={{ marginTop: '1rem' }}>
            <thead>
              <tr><th>ID</th><th>Name</th><th>Email</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td><td>{u.name}</td><td>{u.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Note: <code>useState&lt;User[]&gt;</code> gives full type safety on state and updates.
          </p>
        </DemoCard>
      </section>
    </div>
  );
}
