import { useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, DemoCard } from '../components/ui';

// ---------------------------------------------------------------------------
// A step-through simulation of Allegro's independent deployment flow
// (based on the public post on blog.allegro.tech — see docs/allegro-deployment-pipeline.md).
//
// Per microfrontend: publish → VTE → registry + validator → Test → Prod 0% →
// Prod 5% (canary + 10-min soak) → Prod 95% → cleanup, with rollback at any
// point. A separate slice models the scheduled opbox-web host deploys
// (sandbox → canary 0% → 1% → 10% → 100%).
// ---------------------------------------------------------------------------

type ComponentName = 'MarketPanel' | 'OfferCard';

const V1 = '1.0.0';
const V2 = '2.0.0';

type LogType = 'info' | 'success' | 'warning' | 'error';

interface LogEntry {
  id: number;
  type: LogType;
  message: string;
}

interface ComponentPipeline {
  artifactory: string[]; // published artifacts
  inRegistry: string[]; // versions admitted to the Dependencies Registry
  vte: string | null; // version enabled in the Virtual Test Environment
  test: string | null; // version enabled in Test
  prod0: string | null; // version enabled in Production 0% (internal)
  prod5: string | null; // version enabled in Production 5% (canary slice)
  prod95: string; // version serving full external traffic
  soakDone: boolean; // 10-minute soak at 5% completed
  broken: string[]; // versions with an injected fault
}

type HostStage = 'idle' | 'sandbox' | 'canary0' | 'ramp1' | 'ramp10' | 'done' | 'halted';

interface HostState {
  stage: HostStage;
  failed: boolean; // injected host-deploy fault
}

interface PipelineState {
  components: Record<ComponentName, ComponentPipeline>;
  host: HostState;
  log: LogEntry[];
  nextLogId: number;
}

type PipelineAction =
  | { type: 'PUBLISH'; name: ComponentName }
  | { type: 'INSTALL_VTE'; name: ComponentName }
  | { type: 'SUBMIT_REGISTRY'; name: ComponentName }
  | { type: 'ENABLE_TEST'; name: ComponentName }
  | { type: 'ENABLE_PROD0'; name: ComponentName }
  | { type: 'ENABLE_PROD5'; name: ComponentName }
  | { type: 'SOAK'; name: ComponentName }
  | { type: 'ENABLE_PROD95'; name: ComponentName }
  | { type: 'ROLLBACK'; name: ComponentName }
  | { type: 'CLEANUP'; name: ComponentName }
  | { type: 'TOGGLE_FAULT'; name: ComponentName }
  | { type: 'HOST_ADVANCE' }
  | { type: 'HOST_TOGGLE_FAULT' }
  | { type: 'RESET' };

function initialComponent(): ComponentPipeline {
  return {
    artifactory: [V1],
    inRegistry: [V1],
    vte: null,
    test: V1,
    prod0: V1,
    prod5: V1,
    prod95: V1,
    soakDone: false,
    broken: [],
  };
}

function initialState(): PipelineState {
  return {
    components: { MarketPanel: initialComponent(), OfferCard: initialComponent() },
    host: { stage: 'idle', failed: false },
    log: [
      {
        id: 0,
        type: 'info',
        message: 'Pipeline initialized — MarketPanel and OfferCard run v1.0.0 in all environments.',
      },
    ],
    nextLogId: 1,
  };
}

function withLog(state: PipelineState, type: LogType, message: string): PipelineState {
  return {
    ...state,
    log: [{ id: state.nextLogId, type, message }, ...state.log],
    nextLogId: state.nextLogId + 1,
  };
}

function patchComponent(
  state: PipelineState,
  name: ComponentName,
  patch: Partial<ComponentPipeline>,
): PipelineState {
  return {
    ...state,
    components: { ...state.components, [name]: { ...state.components[name], ...patch } },
  };
}

/** Roll the candidate back to the version serving full traffic (Prod 95%). */
function rollbackToStable(state: PipelineState, name: ComponentName): PipelineState {
  const c = state.components[name];
  return patchComponent(state, name, { prod0: c.prod95, prod5: c.prod95, soakDone: false });
}

function pipelineReducer(state: PipelineState, action: PipelineAction): PipelineState {
  switch (action.type) {
    case 'RESET': {
      const fresh = initialState();
      return {
        ...fresh,
        log: [{ id: 0, type: 'info', message: 'Pipeline reset — both microfrontends back to v1.0.0 everywhere.' }],
      };
    }

    case 'PUBLISH': {
      const c = state.components[action.name];
      if (c.artifactory.includes(V2)) {
        return withLog(state, 'warning', `${action.name} v${V2} is already published.`);
      }
      const next = patchComponent(state, action.name, { artifactory: [...c.artifactory, V2] });
      return withLog(next, 'info', `📦 CI build passed — ${action.name} v${V2} published to Artifactory as an immutable artifact (GitHub Actions).`);
    }

    case 'INSTALL_VTE': {
      const c = state.components[action.name];
      if (!c.artifactory.includes(V2)) {
        return withLog(state, 'warning', `${action.name}: publish v${V2} to Artifactory first.`);
      }
      if (c.vte === V2) {
        return withLog(state, 'warning', `${action.name} v${V2} is already enabled in the VTE.`);
      }
      const next = patchComponent(state, action.name, { vte: V2 });
      return withLog(next, 'info', `🧪 Developer Portal → Dependencies Registry → Hermes notified all opbox-web instances; ${action.name} v${V2} downloaded from Artifactory and enabled in the VTE.`);
    }

    case 'SUBMIT_REGISTRY': {
      const c = state.components[action.name];
      if (c.vte !== V2) {
        return withLog(state, 'warning', `${action.name}: verify v${V2} in a VTE before submitting it to the registry.`);
      }
      if (c.inRegistry.includes(V2)) {
        return withLog(state, 'warning', `${action.name} v${V2} is already in the Dependencies Registry.`);
      }
      if (c.broken.includes(V2)) {
        return withLog(state, 'error', `❌ Dependencies Validator rejected ${action.name} v${V2}: monitoring/performance standards not met. Remove the fault and resubmit.`);
      }
      const next = patchComponent(state, action.name, { inRegistry: [...c.inRegistry, V2] });
      return withLog(next, 'success', `✅ Dependencies Validator approved ${action.name} v${V2} — opbox-web rebuild triggered via GitHub API and deployed to Test (ready to enable).`);
    }

    case 'ENABLE_TEST': {
      const c = state.components[action.name];
      if (!c.inRegistry.includes(V2)) {
        return withLog(state, 'warning', `${action.name}: submit v${V2} to the Dependencies Registry first.`);
      }
      if (c.test === V2) {
        return withLog(state, 'warning', `${action.name} v${V2} is already enabled in Test.`);
      }
      const next = patchComponent(state, action.name, { test: V2 });
      return withLog(next, 'info', `🧪 ${action.name} v${V2} enabled in Test (allegrosandbox) — verify with Opbox Inspector before promoting.`);
    }

    case 'ENABLE_PROD0': {
      const c = state.components[action.name];
      if (c.test !== V2) {
        return withLog(state, 'warning', `${action.name}: enable v${V2} in Test first.`);
      }
      if (c.prod0 === V2) {
        return withLog(state, 'warning', `${action.name} v${V2} is already enabled in Production 0%.`);
      }
      const next = patchComponent(state, action.name, { prod0: V2 });
      return withLog(next, 'info', `🏢 ${action.name} v${V2} enabled in Production 0% — internal traffic only, no external users yet.`);
    }

    case 'ENABLE_PROD5': {
      const c = state.components[action.name];
      if (c.prod0 !== V2) {
        return withLog(state, 'warning', `${action.name}: enable v${V2} in Production 0% first.`);
      }
      if (c.prod5 === V2) {
        return withLog(state, 'warning', `${action.name} v${V2} is already enabled in Production 5%.`);
      }
      if (c.broken.includes(V2)) {
        const next = rollbackToStable(state, action.name);
        return withLog(next, 'error', `💥 Health check failed at Production 5% — rollout halted, on-call notified. v${c.prod95} serves all traffic again.`);
      }
      const next = patchComponent(state, action.name, { prod5: V2, soakDone: false });
      return withLog(next, 'info', `🚀 ${action.name} v${V2} enabled in Production 5% — canary serving 5% of external traffic. 10-minute soak required.`);
    }

    case 'SOAK': {
      const c = state.components[action.name];
      if (c.prod5 !== V2) {
        return withLog(state, 'warning', `${action.name}: enable the canary at Production 5% first.`);
      }
      if (c.soakDone) {
        return withLog(state, 'warning', `${action.name}: the soak is already complete.`);
      }
      if (c.broken.includes(V2)) {
        const next = rollbackToStable(state, action.name);
        return withLog(next, 'error', `💥 Errors detected during the 10-minute soak at 5% — rollout halted, on-call paged. Rolled back to v${c.prod95}.`);
      }
      const next = patchComponent(state, action.name, { soakDone: true });
      return withLog(next, 'success', `⏱️ 10-minute soak at 5% complete — no errors. Ready to promote to Production 95%.`);
    }

    case 'ENABLE_PROD95': {
      const c = state.components[action.name];
      if (!c.soakDone) {
        return withLog(state, 'warning', `${action.name}: complete the 10-minute soak at 5% first.`);
      }
      if (c.prod95 === V2) {
        return withLog(state, 'warning', `${action.name} v${V2} already serves full traffic.`);
      }
      if (c.broken.includes(V2)) {
        const next = rollbackToStable(state, action.name);
        return withLog(next, 'error', `💥 Health check failed at Production 95% — rollout halted, on-call notified. Rolled back to v${c.prod95}.`);
      }
      const next = patchComponent(state, action.name, { prod95: V2, prod0: V2, prod5: V2, soakDone: false });
      return withLog(next, 'success', `🎉 ${action.name} v${V2} enabled in Production 95% — all production environments now serve v${V2}. v${V1} retained for rollback.`);
    }

    case 'ROLLBACK': {
      const c = state.components[action.name];
      const candidateActive = c.prod95 !== V2 && (c.prod0 === V2 || c.prod5 === V2);
      if (!candidateActive) {
        return withLog(state, 'warning', `${action.name}: no rollout in progress — nothing to roll back.`);
      }
      const next = rollbackToStable(state, action.name);
      return withLog(next, 'warning', `↩️ Rolled back ${action.name}: v${V2} disabled in Prod 0%/5% — v${c.prod95} (Production 95%) serves all traffic again. Rollback = re-enabling the previous version.`);
    }

    case 'CLEANUP': {
      const c = state.components[action.name];
      if (!c.artifactory.includes(V1)) {
        return withLog(state, 'warning', `v${V1} was already removed.`);
      }
      const inUse = [
        c.vte === V1 ? 'VTE' : null,
        c.test === V1 ? 'Test' : null,
        c.prod0 === V1 ? 'Production 0%' : null,
        c.prod5 === V1 ? 'Production 5%' : null,
        c.prod95 === V1 ? 'Production 95%' : null,
      ].filter((e): e is string => e !== null);
      if (inUse.length > 0) {
        return withLog(state, 'error', `🚫 Cannot remove v${V1} — still in use in ${inUse.join(', ')}. A version can only be deleted when no environment uses it.`);
      }
      const next = patchComponent(state, action.name, {
        artifactory: c.artifactory.filter((v) => v !== V1),
        inRegistry: c.inRegistry.filter((v) => v !== V1),
      });
      return withLog(next, 'success', `🧹 v${V1} removed from Artifactory and the Dependencies Registry — no environment uses it anymore.`);
    }

    case 'TOGGLE_FAULT': {
      const c = state.components[action.name];
      const isBroken = c.broken.includes(V2);
      const next = patchComponent(state, action.name, {
        broken: isBroken ? c.broken.filter((v) => v !== V2) : [...c.broken, V2],
      });
      return isBroken
        ? withLog(next, 'info', `🔧 Fault removed from ${action.name} v${V2} — checks will pass again.`)
        : withLog(next, 'warning', `🐛 Fault injected into ${action.name} v${V2} — the validator and health checks will fail.`);
    }

    case 'HOST_ADVANCE': {
      const h = state.host;
      switch (h.stage) {
        case 'idle':
          return withLog({ ...state, host: { ...h, stage: 'sandbox' } }, 'info', '🤖 Scheduled host deploy started (3×/business day): opbox-web built with the latest registry, published to Artifactory, deployed to sandbox.');
        case 'sandbox':
          return withLog({ ...state, host: { ...h, stage: 'canary0' } }, 'info', '🐤 Deployed to canary 0% — running automated tests + 8-minute synthetic traffic…');
        case 'canary0':
          if (h.failed) {
            return withLog({ ...state, host: { ...h, stage: 'halted' } }, 'error', '💥 Synthetic tests failed at canary 0% — deploy halted, on-call notified; the Opbox on-call engineer decides whether to rerun from this step.');
          }
          return withLog({ ...state, host: { ...h, stage: 'ramp1' } }, 'info', '📈 Canary 0% checks passed — routing 1% of traffic (10-minute monitoring window).');
        case 'ramp1':
          if (h.failed) {
            return withLog({ ...state, host: { ...h, stage: 'halted' } }, 'error', '💥 Errors detected at 1% — deploy halted, on-call notified; the Opbox on-call engineer decides whether to rerun from this step.');
          }
          return withLog({ ...state, host: { ...h, stage: 'ramp10' } }, 'info', '📈 1% stable after 10 minutes — ramping to 10% (another 10-minute window).');
        case 'ramp10':
          if (h.failed) {
            return withLog({ ...state, host: { ...h, stage: 'halted' } }, 'error', '💥 Errors detected at 10% — deploy halted, on-call notified; the Opbox on-call engineer decides whether to rerun from this step.');
          }
          return withLog({ ...state, host: { ...h, stage: 'done' } }, 'success', '🎉 No errors — the new opbox-web now serves 100% of production traffic; developers are notified and their new dependency versions become available for activation on Prod 0% / 5% / 95%.');
        case 'done':
        case 'halted':
          return withLog({ ...state, host: { ...h, stage: 'idle' } }, 'info', 'Host deploy pipeline reset — ready for the next scheduled run.');
      }
    }

    case 'HOST_TOGGLE_FAULT': {
      const h = state.host;
      const next = { ...state, host: { ...h, failed: !h.failed } };
      return h.failed
        ? withLog(next, 'info', '🔧 Host deploy fault removed — automated checks will pass.')
        : withLog(next, 'warning', '🐛 Host deploy fault injected — the next automated gate will fail.');
    }
  }
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

const hostLabels: Record<HostStage, string> = {
  idle: 'Idle',
  sandbox: 'Sandbox',
  canary0: 'Canary 0%',
  ramp1: 'Ramp 1%',
  ramp10: 'Ramp 10%',
  done: 'Live at 100%',
  halted: 'Halted',
};

export default function Pipeline() {
  const [selected, setSelected] = useState<ComponentName>('MarketPanel');
  const [state, dispatch] = useReducer(pipelineReducer, null, initialState);

  const c = state.components[selected];
  const published = c.artifactory.includes(V2);
  const vteDone = c.vte === V2;
  const registryDone = c.inRegistry.includes(V2);
  const testDone = c.test === V2;
  const prod0Done = c.prod0 === V2;
  const prod5Done = c.prod5 === V2;
  const prod95Done = c.prod95 === V2;
  const cleaned = !c.artifactory.includes(V1);
  const candidateActive = !prod95Done && (prod0Done || prod5Done);
  const faultOn = c.broken.includes(V2);
  const canToggleFault = published && !prod95Done;

  const stages = [
    { key: 'publish', title: '1 · Publish to Artifactory', via: 'GitHub Actions CI → immutable versioned artifact', done: published, ready: !published, button: 'Publish v2.0.0', run: () => dispatch({ type: 'PUBLISH', name: selected }) },
    { key: 'vte', title: '2 · Install & enable in VTE', via: 'Developer Portal → Dependencies Registry → Hermes → opbox-web instances', done: vteDone, ready: published && !vteDone, button: 'Install & enable in VTE', run: () => dispatch({ type: 'INSTALL_VTE', name: selected }) },
    { key: 'registry', title: '3 · Dependencies Registry + Validator', via: 'Validator checks standards → opbox-web rebuild via GitHub API → Test', done: registryDone, ready: vteDone && !registryDone, button: 'Submit to registry', run: () => dispatch({ type: 'SUBMIT_REGISTRY', name: selected }) },
    { key: 'test', title: '4 · Test environment', via: 'allegrosandbox · verify with Opbox Inspector', done: testDone, ready: registryDone && !testDone, button: 'Enable in Test', run: () => dispatch({ type: 'ENABLE_TEST', name: selected }) },
    { key: 'prod0', title: '5 · Production 0% (internal)', via: 'internal traffic only — no external users', done: prod0Done, ready: testDone && !prod0Done, button: 'Enable in Prod 0%', run: () => dispatch({ type: 'ENABLE_PROD0', name: selected }) },
    { key: 'prod5', title: '6 · Production 5% (canary)', via: '5% of external traffic · health checks + on-call monitoring', done: prod5Done, ready: prod0Done && !prod5Done, button: 'Enable in Prod 5%', run: () => dispatch({ type: 'ENABLE_PROD5', name: selected }) },
    { key: 'soak', title: '7 · 10-minute soak at 5%', via: 'must remain error-free for ≥10 minutes', done: c.soakDone, ready: prod5Done && !c.soakDone, button: 'Complete 10-min soak', run: () => dispatch({ type: 'SOAK', name: selected }) },
    { key: 'prod95', title: '8 · Production 95% (full traffic)', via: 'previous version retained for instant rollback', done: prod95Done, ready: c.soakDone && !prod95Done, button: 'Enable in Prod 95%', run: () => dispatch({ type: 'ENABLE_PROD95', name: selected }) },
    { key: 'cleanup', title: '9 · Remove old version v1.0.0', via: 'Artifactory + Dependencies Registry · only when unused everywhere', done: cleaned, ready: !cleaned, button: 'Remove v1.0.0', run: () => dispatch({ type: 'CLEANUP', name: selected }) },
  ];

  const envs = [
    { label: 'VTE', version: c.vte, note: 'dynamic loading (dev only)' },
    { label: 'Test', version: c.test, note: 'allegrosandbox' },
    { label: 'Prod 0%', version: c.prod0, note: 'internal only' },
    { label: 'Prod 5%', version: c.prod5, note: 'external canary' },
    { label: 'Prod 95%', version: c.prod95, note: 'full traffic' },
  ];

  const prod5Version = c.prod5 ?? c.prod95;
  const split =
    prod5Version === c.prod95
      ? [{ version: c.prod95, pct: 100 }]
      : [
          { version: c.prod95, pct: 95 },
          { version: prod5Version, pct: 5 },
        ];

  let hint: string;
  if (!published) {
    hint = 'Next: publish v2.0.0 — CI builds and pushes an immutable artifact to Artifactory.';
  } else if (!vteDone) {
    hint = 'Next: install & enable v2.0.0 in a VTE via the Developer Portal (Hermes notifies the host instances).';
  } else if (!registryDone) {
    hint = faultOn
      ? 'v2.0.0 has an injected fault — the Dependencies Validator will reject it. Try submitting, then remove the fault and resubmit.'
      : 'Next: submit v2.0.0 to the Dependencies Registry — the Validator gates it before the host rebuild.';
  } else if (!testDone) {
    hint = 'Next: enable v2.0.0 in the Test environment.';
  } else if (!prod0Done) {
    hint = 'Next: enable in Production 0% (internal traffic only).';
  } else if (!prod5Done) {
    hint = 'Next: enable the canary at Production 5%. Tip: inject a fault first to watch the health check halt the rollout.';
  } else if (!c.soakDone) {
    hint = 'Soak in progress — complete the 10-minute window at 5% before promoting.';
  } else if (!prod95Done) {
    hint = 'Next: promote to Production 95% (full external traffic).';
  } else if (!cleaned) {
    hint = 'Fully promoted! Final step: remove v1.0.0 now that no environment uses it.';
  } else {
    hint = 'Flow complete for this microfrontend. Switch component or reset the pipeline.';
  }

  const hostButton =
    state.host.stage === 'idle'
      ? 'Run scheduled deploy'
      : state.host.stage === 'done' || state.host.stage === 'halted'
        ? 'Reset host deploy'
        : 'Advance host deploy';

  return (
    <div>
      <div className="page-header">
        <h2>Allegro's microfrontend deployment pipeline</h2>
        <p>
          opbox-web renders Allegro's entire frontend — 1206 dependencies maintained by 126 teams,
          each shipping independently. This page maps the real flow published on the Allegro tech
          blog, then lets you step through it yourself. New to registries and canaries? Start with the{' '}
          <Link to="/microfrontends" style={{ color: 'var(--accent)' }}>
            Microfrontends module
          </Link>{' '}
          first.
        </p>
      </div>

      <section className="section">
        <h3>The real flow</h3>
        <ol style={{ marginLeft: '1.25rem', marginBottom: '0.75rem' }}>
          <li><strong>Publish</strong> — merge to main; GitHub Actions builds and publishes an immutable version to Artifactory (snapshot / beta / full).</li>
          <li><strong>VTE</strong> — install via the Developer Portal; the Dependencies Registry notifies opbox-web instances through Hermes; the version loads dynamically and is enabled in a Virtual Test Environment.</li>
          <li><strong>Registry admission</strong> — the Dependencies Validator checks org standards; on pass, a GitHub API call triggers an opbox-web rebuild deployed to Test within minutes. On Production, the version becomes enable-able only after the next automated opbox-web deploy (3×/business day).</li>
          <li><strong>Staged promotion, in strict order</strong> — Test → Production 0% (internal) → Production 5% (≥10 min soak) → Production 95% (full traffic), verified with Opbox Inspector. New versions are disabled by default until explicitly enabled.</li>
          <li><strong>Automated host deploys</strong> — 3×/business day: build → sandbox → canary 0% (auto tests + 8-min synthetic traffic) → 1% → 10% (10-min monitoring windows) → 100%. Safety gates check outages and deployment hours; any error auto-halts the pipeline and notifies the Opbox on-call engineer.</li>
          <li><strong>Cleanup & rollback</strong> — old versions removable only when unused in every environment; rollback = re-enable the previous version.</li>
        </ol>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          By the numbers (at publication): 1206 dependencies · 126 teams · 371 automated deploys ·
          32 207 dynamic VTE installations · ~240 man-days saved in June 2026 alone · developer
          satisfaction 8.7/10.
        </p>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Source:{' '}
          <a
            href="https://blog.allegro.tech/2026/08/how-we-achieved-independent-deployments-in-a-micro-frontend-architecture.html"
            target="_blank"
            rel="noreferrer"
            style={{ color: 'var(--accent)' }}
          >
            How we achieved independent deployments in a micro-frontend architecture
          </a>{' '}
          (blog.allegro.tech). Full notes: <code>docs/allegro-deployment-pipeline.md</code>.
        </p>
      </section>

      <section className="section">
        <h3>Service deployments vs dependency deployments</h3>
        <p>
          The stepper below simulates <strong>dependency</strong> deployments — component versions
          shipping through the registry. <strong>Service</strong> deployments (opbox-web itself,
          backend services like Hermes) go through the automated pipeline modeled in the
          "Scheduled host deploys" strip: build → sandbox → canary 0% → 1% → 10% → 100%, with
          monitoring windows and safety gates. Services run on Kubernetes; Hermes modules are
          stateless, scale horizontally, and are packaged as Gradle distZips configured via
          environment variables.
        </p>
        <table className="table">
          <thead>
            <tr><th></th><th>Dependency deployment</th><th>Service deployment</th></tr>
          </thead>
          <tbody>
            <tr><td>What ships</td><td>One component version (npm package)</td><td>Whole service artifact</td></tr>
            <tr><td>Trigger</td><td>Developer via Developer Portal</td><td>Automated schedule (3×/business day)</td></tr>
            <tr><td>Path</td><td>Registry → Test → 0% → 5% → 95%</td><td>Build → sandbox → canary 0% → 1% → 10% → 100%</td></tr>
            <tr><td>Rollback</td><td>Re-enable previous version (instant)</td><td>Redeploy previous artifact via pipeline</td></tr>
          </tbody>
        </table>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          We also ran Hermes locally as a miniature service deployment: docker compose built the
          module images and started frontend, consumers, and management — without the canary
          stages and safety gates of a real pipeline. Details: docs/allegro-deployment-pipeline.md.
        </p>
      </section>

      <section className="section">
        <h3>Interactive simulation</h3>
        <p>
          Step one microfrontend through the whole flow. Each stage names the services involved;
          inject a fault at any point to watch the validator, health checks, and on-call
          automation protect production. The other microfrontend keeps running untouched.
        </p>
        <DemoCard label="Allegro deployment pipeline lab">
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem', alignItems: 'center' }}>
            {(['MarketPanel', 'OfferCard'] as ComponentName[]).map((name) => (
              <button
                key={name}
                className={selected === name ? 'btn' : 'btn btn-secondary'}
                aria-pressed={selected === name}
                onClick={() => setSelected(name)}
              >
                {name}
              </button>
            ))}
            {candidateActive && (
              <button className="btn btn-secondary" onClick={() => dispatch({ type: 'ROLLBACK', name: selected })}>
                Rollback
              </button>
            )}
            <button className="btn btn-secondary" onClick={() => dispatch({ type: 'RESET' })}>
              Reset pipeline
            </button>
          </div>

          <label
            style={{
              display: 'flex',
              gap: '0.5rem',
              alignItems: 'center',
              fontSize: '0.9rem',
              marginBottom: '0.5rem',
              cursor: canToggleFault ? 'pointer' : 'not-allowed',
              color: canToggleFault ? 'var(--text)' : 'var(--text-muted)',
            }}
          >
            <input
              type="checkbox"
              disabled={!canToggleFault}
              checked={faultOn}
              onChange={() => dispatch({ type: 'TOGGLE_FAULT', name: selected })}
            />
            Inject fault into v2.0.0 (fail validator & health checks)
          </label>

          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            💡 {hint}
          </p>

          <div style={{ marginBottom: '1.25rem' }}>
            {stages.map((s) => (
              <div
                key={s.key}
                style={{
                  display: 'flex',
                  gap: '0.75rem',
                  alignItems: 'center',
                  padding: '0.55rem 0',
                  borderBottom: '1px solid var(--border)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ width: '64px', flexShrink: 0 }}>
                  {s.done ? (
                    <Badge type="success">done</Badge>
                  ) : s.ready ? (
                    <Badge type="info">ready</Badge>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>locked</span>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{s.title}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.via}</div>
                </div>
                {!s.done && s.ready && (
                  <button className="btn" onClick={s.run}>
                    {s.button}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '0.75rem',
              marginBottom: '0.75rem',
            }}
          >
            {envs.map((e) => (
              <div key={e.label} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '0.6rem' }}>
                <div className="demo-label" style={{ marginBottom: '0.3rem' }}>{e.label}</div>
                {e.version ? (
                  <Badge type="info">v{e.version}</Badge>
                ) : (
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                )}
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>{e.note}</div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: '0.85rem', marginBottom: '0.4rem' }}>
            External traffic: {split.map((s) => `${s.pct}% v${s.version}`).join(' · ')}
          </div>
          <div style={{ display: 'flex', height: '10px', borderRadius: '999px', overflow: 'hidden', marginBottom: '1.25rem', background: 'var(--code-bg)' }}>
            {split.map((s) => (
              <div
                key={s.version}
                style={{ width: `${s.pct}%`, background: s.pct === 5 ? 'var(--warning)' : 'var(--accent)' }}
                title={`v${s.version} — ${s.pct}%`}
              />
            ))}
          </div>

          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '0.75rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              <strong style={{ fontSize: '0.9rem' }}>Scheduled host deploys (3×/business day)</strong>
              <Badge type={state.host.stage === 'halted' ? 'error' : state.host.stage === 'done' ? 'success' : 'info'}>
                {hostLabels[state.host.stage]}
              </Badge>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              opbox-web: build → sandbox → canary 0% (auto tests + 8-min synthetic traffic) → 1% → 10% (10-min windows) → 100% · safety gates + auto-halt with Opbox on-call notification
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-secondary" onClick={() => dispatch({ type: 'HOST_ADVANCE' })}>
                {hostButton}
              </button>
              <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', fontSize: '0.85rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={state.host.failed}
                  onChange={() => dispatch({ type: 'HOST_TOGGLE_FAULT' })}
                />
                Simulate host deploy failure
              </label>
            </div>
          </div>

          <div className="demo-label">Event log (newest first)</div>
          <div
            aria-label="Event log"
            style={{
              maxHeight: '220px',
              overflowY: 'auto',
              background: 'var(--code-bg)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              padding: '0.75rem',
            }}
          >
            {state.log.map((entry) => (
              <div key={entry.id} style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', fontSize: '0.85rem', marginBottom: '0.4rem' }}>
                <Badge type={entry.type}>{entry.type}</Badge>
                <span
                  style={{
                    color:
                      entry.type === 'error'
                        ? 'var(--error)'
                        : entry.type === 'success'
                          ? 'var(--success)'
                          : 'var(--text)',
                  }}
                >
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        </DemoCard>
      </section>

      <section className="section">
        <h3>Key takeaways</h3>
        <ul>
          <li><strong>New versions are disabled by default</strong> — traffic stays on the previous version until someone explicitly enables the new one; that is what makes rollback instant.</li>
          <li><strong>Immutable versioned artifacts</strong> — any version can be re-enabled instantly.</li>
          <li><strong>A central registry + validator</strong> decouples "code merged" from "version allowed to run".</li>
          <li><strong>Strict promotion order with soak windows</strong> catches errors before they reach everyone.</li>
          <li><strong>Rollback is a configuration change</strong> (re-enable the previous version), not a redeploy.</li>
          <li><strong>Automated canary deploys with synthetic traffic</strong> protect the host shell itself.</li>
          <li><strong>Runtime dynamic loading costs memory</strong> — Allegro limits it to VTEs and rebuilds the host for higher environments.</li>
        </ul>
      </section>
    </div>
  );
}
