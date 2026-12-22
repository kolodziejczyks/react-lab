export interface NavItem {
  path: string;
  label: string;
  section: string;
  description: string;
}

export const navigation: NavItem[] = [
  { path: '/', label: 'Home', section: 'Overview', description: 'Welcome & topic overview' },
  { path: '/javascript', label: 'JavaScript', section: 'Languages', description: 'ES6+ features: closures, prototypes, async, event loop' },
  { path: '/typescript', label: 'TypeScript', section: 'Languages', description: 'Types, generics, utility types, narrowing' },
  { path: '/react', label: 'React Core', section: 'React', description: 'Hooks, reconciliation, rendering, SSR & hydration' },
  { path: '/state', label: 'State Management', section: 'React', description: 'useState, useReducer, Context, lifting state' },
  { path: '/html-css', label: 'HTML & CSS', section: 'Web Fundamentals', description: 'Semantic HTML, flexbox, grid, responsive design' },
  { path: '/rest-api', label: 'REST & CORS', section: 'Web Fundamentals', description: 'Fetch, API contracts, CORS, error handling' },
  { path: '/testing', label: 'Testing', section: 'Quality', description: 'Unit tests (Vitest), E2E (Playwright/Cypress)' },
  { path: '/a11y', label: 'Accessibility', section: 'Quality', description: 'WCAG, semantic HTML, ARIA, keyboard nav' },
  { path: '/performance', label: 'Performance', section: 'Quality', description: 'Memoization, lazy loading, code splitting, Core Web Vitals' },
  { path: '/microfrontends', label: 'Microfrontends', section: 'Architecture', description: 'Independent deployments, version registry, canary rollouts & rollback' },
  { path: '/pipeline', label: 'Delivery Pipeline', section: 'Architecture', description: 'Allegro flow: publish → VTE → registry → staged prod (0% → 5% → 95%)' },
];

export const sections = [...new Set(navigation.map((n) => n.section))];
