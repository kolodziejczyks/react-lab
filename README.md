# React Lab

An interactive React + TypeScript learning app with runnable live demos for core frontend
concepts — JavaScript, TypeScript, React internals, state management, REST APIs, testing,
accessibility, performance, and microfrontends.

## Topics covered

| Module | What's covered |
| --- | --- |
| **JavaScript** | ES6+ foundation: closures, event loop (micro/macrotasks), prototypes, array methods |
| **TypeScript** | Types, interfaces, generics, utility types, discriminated unions, narrowing |
| **React Core** | Hooks rules, reconciliation & keys, useMemo/useRef, CSR vs SSR vs SSG, hydration |
| **State Management** | useState, useReducer, Context API, lifting state, when to use what |
| **HTML & CSS** | Semantic HTML, flexbox, grid, responsive design, utility-first CSS, design tokens |
| **REST & CORS** | HTTP methods/status codes, fetch + error handling, CORS & preflight, API contracts (OpenAPI) |
| **Testing** | Testing pyramid, Vitest + Testing Library unit tests, Playwright/Cypress E2E |
| **Accessibility** | Semantic HTML, ARIA, keyboard navigation, forms/labels, WCAG contrast |
| **Performance** | Core Web Vitals, memoization, code splitting & lazy loading, security basics |
| **Microfrontends** | Independent deployments, version registry, staged rollouts (canary), health checks & rollback |
| **Delivery Pipeline** | Allegro's independent deployment flow: Artifactory publish, VTE, registry validation, staged promotion (0% → 5% → 95%), automated host deploys |

Every module includes runnable live demos — not just static code samples.

## Getting started

```bash
npm install
npm run dev      # start dev server at http://localhost:5173
```

## Scripts

```bash
npm run dev        # dev server
npm run build      # type-check + production build
npm run preview    # preview production build
npm run test       # unit tests (Vitest + Testing Library)
```

## Tech stack

- **React 18** + **TypeScript** (strict mode)
- **Vite** — dev server & bundler (with per-route code splitting via `React.lazy`)
- **React Router** — client-side routing
- **Vitest** + **Testing Library** + **jsdom** — unit testing

## Project structure

```
src/
  components/   Layout (sidebar shell), ui (CodeBlock, DemoCard, Badge)
  data/         navigation config
  pages/        one module per topic, each with live demos
  test/         test setup
  App.tsx       routes (lazy-loaded pages)
  App.test.tsx  app smoke tests
```

## Study notes

- [Allegro's microfrontend deployment pipeline](docs/allegro-deployment-pipeline.md) — the full independent-deployment flow, services, and environments.
