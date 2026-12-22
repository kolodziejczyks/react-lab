import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from './App';
import { navigation } from './data/navigation';

describe('App', () => {
  it('renders the sidebar with all navigation links', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getAllByText('React Lab').length).toBeGreaterThan(0);
    for (const item of navigation) {
      expect(screen.getAllByText(item.label).length).toBeGreaterThan(0);
    }
  });

  it('renders the home page at /', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getAllByText('React Lab').length).toBeGreaterThan(0);
  });
});

describe('navigation config', () => {
  it('has unique paths', () => {
    const paths = navigation.map((n) => n.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('covers all core topics', () => {
    const labels = navigation.map((n) => n.label);
    for (const required of ['JavaScript', 'TypeScript', 'React Core', 'State Management', 'HTML & CSS', 'REST & CORS', 'Testing', 'Accessibility', 'Performance', 'Microfrontends', 'Delivery Pipeline']) {
      expect(labels).toContain(required);
    }
  });
});
