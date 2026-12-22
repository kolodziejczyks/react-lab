import { CodeBlock } from '../components/ui';

export default function Testing() {
  return (
    <div>
      <div className="page-header">
        <h2>Testing</h2>
        <p>
          The role requires experience with unit testing and E2E testing (Cypress, Playwright).
          Know the testing pyramid and what each level is good for.
        </p>
      </div>

      <section className="section">
        <h3>The Testing Pyramid</h3>
        <table className="table">
          <thead>
            <tr><th>Level</th><th>What</th><th>Tool examples</th><th>Speed / Count</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>E2E</strong></td>
              <td>Full user flows in a real browser</td>
              <td>Playwright, Cypress</td>
              <td>Slow, few (critical paths)</td>
            </tr>
            <tr>
              <td><strong>Integration</strong></td>
              <td>Components working together</td>
              <td>Testing Library</td>
              <td>Medium</td>
            </tr>
            <tr>
              <td><strong>Unit</strong></td>
              <td>Isolated functions, hooks, utils</td>
              <td>Vitest, Jest</td>
              <td>Fast, many</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="section">
        <h3>Unit Testing React Components (Vitest + Testing Library)</h3>
        <p>
          Test behavior, not implementation. Query by what users see: roles, labels, text — never
          by CSS classes or internal state.
        </p>
        <CodeBlock
          title="Counter.test.tsx"
          code={`import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Counter } from './Counter';

describe('Counter', () => {
  it('increments when button is clicked', () => {
    render(<Counter />);
    const button = screen.getByRole('button', { name /increment/i });

    fireEvent.click(button);

    expect(screen.getByText('Count: 1')).toBeInTheDocument();
  });

  it('respects the initial value prop', () => {
    render(<Counter initial={5} />);
    expect(screen.getByText('Count: 5')).toBeInTheDocument();
  });
});`}
        />
        <CodeBlock
          title="Testing a custom hook"
          code={`import { renderHook, act } from '@testing-library/react';
import { useCounter } from './useCounter';

it('increments and decrements', () => {
  const { result } = renderHook(() => useCounter(0));

  act(() => result.current.increment());
  expect(result.current.count).toBe(1);

  act(() => result.current.decrement());
  expect(result.current.count).toBe(0);
});`}
        />
        <CodeBlock
          title="Mocking API calls"
          code={`import { vi } from 'vitest';

// Mock global fetch
vi.stubGlobal('fetch', vi.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve([{ id: 1, name: 'Ada' }]),
  }),
));

// Assert it was called
await fetchUsers();
expect(fetch).toHaveBeenCalledWith('/api/users');`}
        />
      </section>

      <section className="section">
        <h3>E2E Testing with Playwright</h3>
        <CodeBlock
          title="login.spec.ts (Playwright)"
          code={`import { test, expect } from '@playwright/test';

test('user can log in and see dashboard', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('secret');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByText('Welcome, Ada')).toBeVisible();
});`}
        />
        <CodeBlock
          title="Cypress equivalent"
          code={`// login.cy.ts
describe('Login', () => {
  it('logs in successfully', () => {
    cy.visit('/login');
    cy.get('input[name="email"]').type('ada@example.com');
    cy.get('input[name="password"]').type('secret');
    cy.contains('button', 'Sign in').click();
    cy.url().should('include', '/dashboard');
    cy.contains('Welcome, Ada').should('be.visible');
  });
});`}
        />
      </section>

      <section className="section">
        <h3>What to Test vs What to Skip</h3>
        <div className="grid-2">
          <div className="card">
            <h4 style={{ color: 'var(--success)' }}>✅ Test these</h4>
            <ul>
              <li>Business logic &amp; utils (pure functions)</li>
              <li>User interactions &amp; visible behavior</li>
              <li>Form validation</li>
              <li>API error states</li>
              <li>Accessibility attributes</li>
            </ul>
          </div>
          <div className="card">
            <h4 style={{ color: 'var(--error)' }}>❌ Skip these</h4>
            <ul>
              <li>Implementation details (internal state)</li>
              <li>CSS classes / styling</li>
              <li>Third-party library internals</li>
              <li>Trivial render tests (snapshot everything)</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
