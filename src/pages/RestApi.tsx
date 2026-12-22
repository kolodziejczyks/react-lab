import { useState } from 'react';
import { CodeBlock, DemoCard, Badge } from '../components/ui';

interface Post {
  id: number;
  title: string;
  body: string;
}

type FetchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: Post[] }
  | { status: 'error'; message: string };

export default function RestApi() {
  const [state, setState] = useState<FetchState>({ status: 'idle' });

  async function fetchPosts() {
    setState({ status: 'loading' });
    try {
      const res = await fetch('https://jsonplaceholder.typicode.com/posts?_limit=5');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: Post[] = await res.json();
      setState({ status: 'success', data });
    } catch (err) {
      setState({ status: 'error', message: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>REST APIs &amp; CORS</h2>
        <p>
          Understanding how frontend apps communicate with backends is explicitly required:
          API contracts, REST conventions, CORS, and robust error handling.
        </p>
      </div>

      <section className="section">
        <h3>HTTP Methods & Status Codes</h3>
        <table className="table">
          <thead>
            <tr><th>Method</th><th>Purpose</th><th>Idempotent</th></tr>
          </thead>
          <tbody>
            <tr><td><code>GET</code></td><td>Retrieve resource</td><td>✅ Yes</td></tr>
            <tr><td><code>POST</code></td><td>Create resource</td><td>❌ No</td></tr>
            <tr><td><code>PUT</code></td><td>Replace resource</td><td>✅ Yes</td></tr>
            <tr><td><code>PATCH</code></td><td>Partially update</td><td>❌ No</td></tr>
            <tr><td><code>DELETE</code></td><td>Remove resource</td><td>✅ Yes</td></tr>
          </tbody>
        </table>
        <p>Common status codes you'll encounter:</p>
        <table className="table">
          <thead>
            <tr><th>Code</th><th>Meaning</th><th>Frontend handling</th></tr>
          </thead>
          <tbody>
            <tr><td>200 / 201</td><td>Success / Created</td><td>Parse body</td></tr>
            <tr><td>400</td><td>Bad request (validation)</td><td>Show field errors</td></tr>
            <tr><td>401 / 403</td><td>Unauthorized / Forbidden</td><td>Redirect to login / show error</td></tr>
            <tr><td>404</td><td>Not found</td><td>Show not-found view</td></tr>
            <tr><td>422</td><td>Validation error</td><td>Map errors to form fields</td></tr>
            <tr><td>500</td><td>Server error</td><td>Generic error message + retry</td></tr>
          </tbody>
        </table>
      </section>

      <section className="section">
        <h3>Fetch &amp; Error Handling</h3>
        <p>
          <code>fetch</code> only rejects on network errors — HTTP error statuses (404, 500) still
          resolve. Always check <code>res.ok</code>.
        </p>
        <CodeBlock
          code={`async function fetchPosts(): Promise<Post[]> {
  const res = await fetch('/api/posts');
  if (!res.ok) {
    throw new Error('HTTP ' + res.status + ': ' + res.statusText);
  }
  return res.json();
}

// With timeout (AbortController)
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 5000);
try {
  const res = await fetch('/api/posts', { signal: controller.signal });
  // ...
} finally {
  clearTimeout(timeout);
}`}
        />
        <DemoCard label="Live fetch (JSONPlaceholder)">
          <button className="btn" onClick={fetchPosts} disabled={state.status === 'loading'}>
            {state.status === 'loading' ? 'Loading…' : 'Fetch posts'}
          </button>
          {state.status === 'idle' && (
            <p style={{ marginTop: '0.5rem', color: 'var(--text-muted)' }}>Click to fetch 5 posts from a public API.</p>
          )}
          {state.status === 'error' && <Badge type="error">Error: {state.message}</Badge>}
          {state.status === 'success' && (
            <ul style={{ marginTop: '0.75rem' }}>
              {state.data.map((p) => (
                <li key={p.id} style={{ marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                  <strong>{p.id}.</strong> {p.title}
                </li>
              ))}
            </ul>
          )}
        </DemoCard>
      </section>

      <section className="section">
        <h3>CORS — Cross-Origin Resource Sharing</h3>
        <p>
          Browsers block requests from one origin to another by default. The server must opt in via
          <code> Access-Control-Allow-Origin</code> headers. This is why APIs on a different domain
          fail from the browser but work from Postman/curl.
        </p>
        <CodeBlock
          title="What CORS errors look like"
          code={`Access to fetch at 'https://api.other.com/data' from origin 'http://localhost:5173'
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present.`}
        />
        <p>Key response headers the server controls:</p>
        <table className="table">
          <thead>
            <tr><th>Header</th><th>Purpose</th></tr>
          </thead>
          <tbody>
            <tr><td><code>Access-Control-Allow-Origin</code></td><td>Which origins may read the response (<code>*</code> or specific domain)</td></tr>
            <tr><td><code>Access-Control-Allow-Methods</code></td><td>Allowed HTTP methods</td></tr>
            <tr><td><code>Access-Control-Allow-Headers</code></td><td>Allowed request headers (e.g. <code>Authorization</code>)</td></tr>
            <tr><td><code>Access-Control-Max-Age</code></td><td>How long to cache the preflight response</td></tr>
          </tbody>
        </table>
        <p>
          <strong>Preflight:</strong> for non-simple requests (PUT/DELETE, custom headers like{' '}
          <code>Authorization</code>, <code>Content-Type: application/json</code>), the browser sends
          an <code>OPTIONS</code> request first to check permission.
        </p>
      </section>

      <section className="section">
        <h3>API Contracts</h3>
        <p>
          An API contract defines the shape of requests and responses. Frontend and backend teams
          agree on it before implementation — often documented with OpenAPI/Swagger.
        </p>
        <CodeBlock
          title="OpenAPI contract snippet"
          code={`paths:
  /api/users:
    get:
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/User'
components:
  schemas:
    User:
      type: object
      required: [id, name, email]
      properties:
        id: { type: integer }
        name: { type: string }
        email: { type: string, format: email }`}
        />
        <p>
          Generating TypeScript types from an OpenAPI spec (e.g. <code>openapi-typescript</code>)
          guarantees frontend/backend contract alignment.
        </p>
      </section>
    </div>
  );
}
