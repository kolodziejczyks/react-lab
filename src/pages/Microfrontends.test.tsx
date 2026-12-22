import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Microfrontends from './Microfrontends';

function renderPage() {
  return render(
    <MemoryRouter>
      <Microfrontends />
    </MemoryRouter>,
  );
}

function clickButton(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function eventLog() {
  return within(screen.getByLabelText('Event log'));
}

describe('Microfrontends lab', () => {
  it('starts with both microfrontends on v1.0.0 and only publishing enabled', () => {
    renderPage();
    expect(eventLog().getByText(/Lab initialized/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish v2.0.0 to registry' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Deploy latest to Test' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Start rollout (canary 5%)' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Advance rollout' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Rollback' })).toBeDisabled();
  });

  it('ships v2.0.0 through the full flow: publish → test → canary → 95% → 100%', () => {
    renderPage();
    clickButton('Publish v2.0.0 to registry');
    clickButton('Deploy latest to Test');
    clickButton('Start rollout (canary 5%)');
    expect(eventLog().getByText(/Canary started/)).toBeInTheDocument();

    clickButton('Advance rollout'); // 5% → 95%
    expect(eventLog().getByText(/rollout increased to 95%/)).toBeInTheDocument();

    clickButton('Advance rollout'); // 95% → 100%
    expect(eventLog().getByText(/Rollout complete/)).toBeInTheDocument();

    // The host shell now renders the v2 MarketPanel for everyone.
    expect(screen.getByText(/Personalized picks for you/)).toBeInTheDocument();
    // OfferCard was never touched — independent deployment.
    expect(eventLog().getByText(/Lab initialized/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start rollout (canary 5%)' })).toBeDisabled();
  });

  it('blocks a broken version at Test validation', () => {
    renderPage();
    clickButton('Publish v2.0.0 to registry');
    fireEvent.click(screen.getByRole('checkbox', { name: /Inject fault/ }));
    clickButton('Deploy latest to Test');

    expect(eventLog().getByText(/Validation failed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start rollout (canary 5%)' })).toBeDisabled();
    // Production still renders v1 — the broken version never got near users.
    expect(screen.queryByText(/Personalized picks for you/)).not.toBeInTheDocument();
  });

  it('auto-rolls back when the canary fails its health check', () => {
    renderPage();
    clickButton('Publish v2.0.0 to registry');
    clickButton('Deploy latest to Test');
    clickButton('Start rollout (canary 5%)');

    // Break the version mid-rollout, then advance — the health check must catch it.
    fireEvent.click(screen.getByRole('checkbox', { name: /Inject fault/ }));
    clickButton('Advance rollout');

    expect(eventLog().getByText(/Health check failed/)).toBeInTheDocument();
    expect(eventLog().getByText(/automatic rollback to v1.0.0/)).toBeInTheDocument();
    expect(screen.queryByText(/Personalized picks for you/)).not.toBeInTheDocument();
  });

  it('supports a manual rollback during a rollout', () => {
    renderPage();
    clickButton('Publish v2.0.0 to registry');
    clickButton('Deploy latest to Test');
    clickButton('Start rollout (canary 5%)');
    clickButton('Rollback');

    expect(eventLog().getByText(/Rolled back MarketPanel/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Advance rollout' })).toBeDisabled();
  });

  it('releases microfrontends independently — OfferCard flow does not affect MarketPanel', () => {
    renderPage();
    clickButton('OfferCard');
    clickButton('Publish v2.0.0 to registry');
    clickButton('Deploy latest to Test');
    clickButton('Start rollout (canary 5%)');
    clickButton('Advance rollout');
    clickButton('Advance rollout');

    expect(eventLog().getByText(/Rollout complete: OfferCard/)).toBeInTheDocument();
    // OfferCard v2 content is live…
    expect(screen.getByText(/Free shipping/)).toBeInTheDocument();
    // …while MarketPanel still renders v1.
    expect(screen.queryByText(/Personalized picks for you/)).not.toBeInTheDocument();
  });

  it('resets the lab back to the initial state', () => {
    renderPage();
    clickButton('Publish v2.0.0 to registry');
    clickButton('Reset lab');

    expect(eventLog().getByText(/Lab reset/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish v2.0.0 to registry' })).toBeEnabled();
    expect(screen.queryByText(/Personalized picks for you/)).not.toBeInTheDocument();
  });
});
