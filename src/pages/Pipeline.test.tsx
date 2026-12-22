import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Pipeline from './Pipeline';

function renderPage() {
  return render(
    <MemoryRouter>
      <Pipeline />
    </MemoryRouter>,
  );
}

function clickButton(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function eventLog() {
  return within(screen.getByLabelText('Event log'));
}

/** Clicks through the clean happy path up to (and including) the given stage button. */
function promoteThrough(buttons: string[]) {
  for (const b of buttons) clickButton(b);
}

const UP_TO_PROD5 = [
  'Publish v2.0.0',
  'Install & enable in VTE',
  'Submit to registry',
  'Enable in Test',
  'Enable in Prod 0%',
  'Enable in Prod 5%',
];

describe('Delivery Pipeline simulation', () => {
  it('starts with v1.0.0 everywhere and only the first stage ready', () => {
    renderPage();
    expect(eventLog().getByText(/Pipeline initialized/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish v2.0.0' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Enable in Test' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rollback' })).not.toBeInTheDocument();
  });

  it('walks the full promotion path: publish → VTE → registry → test → 0% → 5% → soak → 95% → cleanup', () => {
    renderPage();
    promoteThrough([
      ...UP_TO_PROD5,
      'Complete 10-min soak',
      'Enable in Prod 95%',
      'Remove v1.0.0',
    ]);

    const log = eventLog();
    expect(log.getByText(/published to Artifactory/)).toBeInTheDocument();
    expect(log.getByText(/Hermes notified all opbox-web instances/)).toBeInTheDocument();
    expect(log.getByText(/Dependencies Validator approved/)).toBeInTheDocument();
    expect(log.getByText(/enabled in Production 0%/)).toBeInTheDocument();
    expect(log.getByText(/canary serving 5% of external traffic/)).toBeInTheDocument();
    expect(log.getByText(/10-minute soak at 5% complete/)).toBeInTheDocument();
    expect(log.getByText(/all production environments now serve v2.0.0/)).toBeInTheDocument();
    expect(log.getByText(/removed from Artifactory and the Dependencies Registry/)).toBeInTheDocument();
    expect(screen.getByText(/External traffic: 100% v2.0.0/)).toBeInTheDocument();
  });

  it('blocks cleanup while the old version is still in use', () => {
    renderPage();
    clickButton('Remove v1.0.0');
    expect(eventLog().getByText(/Cannot remove v1.0.0 — still in use/)).toBeInTheDocument();
  });

  it('rejects a faulty version at the Dependencies Validator, then accepts it once fixed', () => {
    renderPage();
    promoteThrough(['Publish v2.0.0', 'Install & enable in VTE']);
    fireEvent.click(screen.getByRole('checkbox', { name: /Inject fault into v2.0.0/ }));
    clickButton('Submit to registry');
    expect(eventLog().getByText(/Dependencies Validator rejected/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: /Inject fault into v2.0.0/ }));
    clickButton('Submit to registry');
    expect(eventLog().getByText(/Dependencies Validator approved/)).toBeInTheDocument();
  });

  it('halts the rollout when the canary health check fails at Prod 5%', () => {
    renderPage();
    promoteThrough(UP_TO_PROD5.slice(0, -1)); // up to Prod 0%
    fireEvent.click(screen.getByRole('checkbox', { name: /Inject fault into v2.0.0/ }));
    clickButton('Enable in Prod 5%');

    const log = eventLog();
    expect(log.getByText(/Health check failed at Production 5%/)).toBeInTheDocument();
    expect(log.getByText(/on-call notified/)).toBeInTheDocument();
    expect(log.getByText(/serves all traffic again/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rollback' })).not.toBeInTheDocument();
  });

  it('halts and auto-rolls back when errors appear during the soak', () => {
    renderPage();
    promoteThrough(UP_TO_PROD5);
    fireEvent.click(screen.getByRole('checkbox', { name: /Inject fault into v2.0.0/ }));
    clickButton('Complete 10-min soak');

    expect(eventLog().getByText(/Errors detected during the 10-minute soak/)).toBeInTheDocument();
    expect(eventLog().getByText(/Rolled back to v1.0.0/)).toBeInTheDocument();
    expect(screen.getByText(/External traffic: 100% v1.0.0/)).toBeInTheDocument();
  });

  it('supports a manual rollback that re-enables the previous version', () => {
    renderPage();
    promoteThrough(UP_TO_PROD5);
    clickButton('Rollback');

    expect(eventLog().getByText(/Rolled back MarketPanel/)).toBeInTheDocument();
    expect(screen.getByText(/External traffic: 100% v1.0.0/)).toBeInTheDocument();
    // The promotion can be retried from Production 0%.
    expect(screen.getByRole('button', { name: 'Enable in Prod 0%' })).toBeEnabled();
  });

  it('ramps the scheduled host deploy to 100%, and halts it on an injected fault', () => {
    renderPage();
    clickButton('Run scheduled deploy');
    clickButton('Advance host deploy'); // sandbox → canary 0%
    clickButton('Advance host deploy'); // canary 0% → 1%
    clickButton('Advance host deploy'); // 1% → 10%
    clickButton('Advance host deploy'); // 10% → 100%
    expect(eventLog().getByText(/serves 100% of production traffic/)).toBeInTheDocument();

    clickButton('Reset host deploy');
    fireEvent.click(screen.getByRole('checkbox', { name: /Simulate host deploy failure/ }));
    clickButton('Run scheduled deploy');
    clickButton('Advance host deploy'); // sandbox → canary 0%
    clickButton('Advance host deploy'); // canary 0% → halted (fault)
    expect(eventLog().getByText(/deploy halted, on-call notified/)).toBeInTheDocument();
  });

  it('releases microfrontends independently — OfferCard does not affect MarketPanel', () => {
    renderPage();
    clickButton('OfferCard');
    promoteThrough([...UP_TO_PROD5, 'Complete 10-min soak', 'Enable in Prod 95%']);

    expect(eventLog().getByText(/OfferCard v2.0.0 enabled in Production 95%/)).toBeInTheDocument();
    // MarketPanel still serves v1.0.0 everywhere.
    clickButton('MarketPanel');
    expect(screen.getByRole('button', { name: 'Publish v2.0.0' })).toBeEnabled();
    expect(screen.getByText(/External traffic: 100% v1.0.0/)).toBeInTheDocument();
  });
});
