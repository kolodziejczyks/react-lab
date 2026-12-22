import { useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, CodeBlock, DemoCard } from '../components/ui';

// ---------------------------------------------------------------------------
// The lab models a tiny microfrontend delivery platform:
// a version registry, a Test environment, and Production with staged rollouts.
// All state transitions live in one reducer — same pattern as the
// State Management module, applied to a deployment pipeline.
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

interface ComponentState {
  registry: string[]; // published versions, oldest → newest
  test: string | null; // version active in Test (must be validated there)
  prod: string; // stable version serving production traffic
  candidate: string | null; // version currently being rolled out
  rollout: number; // % of production traffic on the candidate (5 or 95 while active)
  broken: string[]; // versions with an injected fault
}

interface LabState {
  components: Record<ComponentName, ComponentState>;
  log: LogEntry[];
  nextLogId: number;
}

type LabAction =
  | { type: 'PUBLISH'; name: ComponentName }
  | { type: 'TOGGLE_FAULT'; name: ComponentName }
  | { type: 'DEPLOY_TEST'; name: ComponentName }
  | { type: 'START_ROLLOUT'; name: ComponentName }
  | { type: 'ADVANCE_ROLLOUT'; name: ComponentName }
  | { type: 'ROLLBACK'; name: ComponentName }
  | { type: 'RESET' };

function initialComponent(): ComponentState {
  return { registry: [V1], test: V1, prod: V1, candidate: null, rollout: 0, broken: [] };
}

function initialState(): LabState {
  return {
    components: { MarketPanel: initialComponent(), OfferCard: initialComponent() },
    log: [
      {
        id: 0,
        type: 'info',
        message: 'Lab initialized — MarketPanel and OfferCard run v1.0.0 in Test and Production.',
      },
    ],
    nextLogId: 1,
  };
}

function latestOf(c: ComponentState): string {
  return c.registry[c.registry.length - 1];
}

/** Prepend a log entry (newest first) without mutating state. */
function withLog(state: LabState, type: LogType, message: string): LabState {
  return {
    ...state,
    log: [{ id: state.nextLogId, type, message }, ...state.log],
    nextLogId: state.nextLogId + 1,
  };
}

/** Immutable update of a single microfrontend's slice of state. */
function patchComponent(
  state: LabState,
  name: ComponentName,
  patch: Partial<ComponentState>,
): LabState {
  return {
    ...state,
    components: { ...state.components, [name]: { ...state.components[name], ...patch } },
  };
}

function labReducer(state: LabState, action: LabAction): LabState {
  switch (action.type) {
    case 'RESET': {
      const fresh = initialState();
      return {
        ...fresh,
        log: [{ id: 0, type: 'info', message: 'Lab reset — both microfrontends are back on v1.0.0 everywhere.' }],
      };
    }

    case 'PUBLISH': {
      const c = state.components[action.name];
      if (c.registry.includes(V2)) {
        return withLog(state, 'warning', `${action.name} v${V2} is already in the registry.`);
      }
      const next = patchComponent(state, action.name, { registry: [...c.registry, V2] });
      return withLog(next, 'info', `📦 ${action.name} v${V2} published to the registry (immutable artifact + manifest entry).`);
    }

    case 'TOGGLE_FAULT': {
      const c = state.components[action.name];
      const latest = latestOf(c);
      const isBroken = c.broken.includes(latest);
      const next = patchComponent(state, action.name, {
        broken: isBroken ? c.broken.filter((v) => v !== latest) : [...c.broken, latest],
      });
      return isBroken
        ? withLog(next, 'info', `🔧 Fault removed from ${action.name} v${latest} — the build is healthy again.`)
        : withLog(next, 'warning', `🐛 Fault injected into ${action.name} v${latest} — expect validation and health checks to fail.`);
    }

    case 'DEPLOY_TEST': {
      const c = state.components[action.name];
      const latest = latestOf(c);
      if (c.broken.includes(latest)) {
        return withLog(
          state,
          'error',
          `❌ Validation failed: ${action.name} v${latest} crashed in smoke tests. Test stays on v${c.test ?? '—'} — the broken version never reaches Production.`,
        );
      }
      const next = patchComponent(state, action.name, { test: latest });
      return withLog(next, 'success', `✅ ${action.name} v${latest} deployed to Test — smoke tests passed, version validated.`);
    }

    case 'START_ROLLOUT': {
      const c = state.components[action.name];
      const latest = latestOf(c);
      if (c.candidate !== null) {
        return withLog(state, 'warning', `${action.name}: a rollout is already in progress.`);
      }
      if (c.test !== latest) {
        return withLog(state, 'error', `${action.name} v${latest} has not passed validation in Test yet — deploy it there first.`);
      }
      if (c.broken.includes(latest)) {
        return withLog(state, 'error', `${action.name} v${latest} is flagged as broken — remove the fault first.`);
      }
      const next = patchComponent(state, action.name, { candidate: latest, rollout: 5 });
      return withLog(next, 'info', `🚀 Canary started: ${action.name} v${latest} now serves 5% of production traffic (v${c.prod} keeps 95%).`);
    }

    case 'ADVANCE_ROLLOUT': {
      const c = state.components[action.name];
      if (c.candidate === null) {
        return withLog(state, 'warning', `${action.name}: no rollout in progress.`);
      }
      const candidate = c.candidate;
      // A health check runs on every rollout step — this is what makes canaries safe.
      if (c.broken.includes(candidate)) {
        const next = patchComponent(state, action.name, { candidate: null, rollout: 0 });
        return withLog(next, 'error', `💥 Health check failed for ${action.name} v${candidate} at ${c.rollout}% traffic — automatic rollback to v${c.prod}.`);
      }
      if (c.rollout === 5) {
        const next = patchComponent(state, action.name, { rollout: 95 });
        return withLog(next, 'info', `📈 ${action.name} v${candidate} healthy at 5% — rollout increased to 95% of traffic.`);
      }
      const next = patchComponent(state, action.name, { prod: candidate, candidate: null, rollout: 0 });
      return withLog(next, 'success', `🎉 Rollout complete: ${action.name} v${candidate} now serves 100% of production traffic.`);
    }

    case 'ROLLBACK': {
      const c = state.components[action.name];
      if (c.candidate === null) {
        return withLog(state, 'warning', `${action.name}: no rollout in progress — nothing to roll back.`);
      }
      const next = patchComponent(state, action.name, { candidate: null, rollout: 0 });
      return withLog(next, 'warning', `↩️ Rolled back ${action.name}: candidate v${c.candidate} removed, v${c.prod} serves 100% again. Rollback is a routing change, not a redeploy.`);
    }
  }
}

// ---------------------------------------------------------------------------
// Mock microfrontends — what each version actually renders in the host shell.
// v2 visibly differs from v1; a broken version renders an error instead.
// ---------------------------------------------------------------------------

function MarketPanelMock({ version, broken }: { version: string; broken: boolean }) {
  if (broken) {
    return (
      <div style={{ border: '1px dashed var(--error)', borderRadius: 'var(--radius)', padding: '0.75rem', color: 'var(--error)', fontSize: '0.85rem' }}>
        💥 MarketPanel v{version} crashed while rendering: Cannot read properties of undefined (reading 'deals')
      </div>
    );
  }
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '0.75rem', fontSize: '0.85rem' }}>
      <strong>MarketPanel</strong> <Badge type={version === V2 ? 'info' : 'success'}>v{version}</Badge>
      <ul style={{ margin: '0.5rem 0 0 1.25rem' }}>
        {version === V2 ? (
          <>
            <li>✨ Personalized picks for you</li>
            <li>Deal of the day</li>
            <li>Your size is back in stock</li>
          </>
        ) : (
          <>
            <li>Deal of the day</li>
            <li>Popular categories</li>
          </>
        )}
      </ul>
    </div>
  );
}

function OfferCardMock({ version, broken }: { version: string; broken: boolean }) {
  if (broken) {
    return (
      <div style={{ border: '1px dashed var(--error)', borderRadius: 'var(--radius)', padding: '0.75rem', color: 'var(--error)', fontSize: '0.85rem' }}>
        💥 OfferCard v{version} crashed: failed to load offer details (HTTP 500)
      </div>
    );
  }
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '0.75rem', fontSize: '0.85rem' }}>
      <strong>OfferCard</strong> <Badge type={version === V2 ? 'info' : 'success'}>v{version}</Badge>
      <div style={{ marginTop: '0.5rem' }}>Wireless mouse — <strong>49.99 PLN</strong></div>
      {version === V2 && (
        <div style={{ marginTop: '0.4rem', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <Badge type="success">🚚 Free shipping</Badge>
          <Badge type="info">★★★★☆ (128 opinions)</Badge>
        </div>
      )}
      <span
        style={{
          display: 'inline-block',
          marginTop: '0.5rem',
          background: 'var(--accent)',
          color: 'var(--bg)',
          borderRadius: 'var(--radius)',
          padding: '0.2rem 0.8rem',
          fontWeight: 600,
          fontSize: '0.8rem',
        }}
      >
        {version === V2 ? 'Buy now' : 'Buy'}
      </span>
    </div>
  );
}

/** The host shell composes both microfrontends and splits traffic during a rollout. */
function HostShellPreview({ name, c }: { name: ComponentName; c: ComponentState }) {
  const Mock = name === 'MarketPanel' ? MarketPanelMock : OfferCardMock;
  const candidateBroken = c.candidate !== null && c.broken.includes(c.candidate);
  return (
    <div style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        <strong>{name}</strong>
        <Badge type="success">prod v{c.prod}</Badge>
        {c.candidate !== null && (
          <Badge type={candidateBroken ? 'error' : 'warning'}>
            candidate v{c.candidate} @ {c.rollout}%
          </Badge>
        )}
      </div>
      {c.candidate !== null ? (
        <div className="grid-2">
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
              {100 - c.rollout}% of users see:
            </div>
            <Mock version={c.prod} broken={false} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
              {c.rollout}% of users see:
            </div>
            <Mock version={c.candidate} broken={candidateBroken} />
          </div>
        </div>
      ) : (
        <Mock version={c.prod} broken={false} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Microfrontends() {
  const [selected, setSelected] = useState<ComponentName>('MarketPanel');
  const [state, dispatch] = useReducer(labReducer, null, initialState);

  const c = state.components[selected];
  const latest = latestOf(c);
  const rolloutActive = c.candidate !== null;
  const latestBroken = c.broken.includes(latest);

  const canPublish = !c.registry.includes(V2);
  const canDeployTest = c.test !== latest;
  const canStartRollout = !rolloutActive && c.test === latest && !latestBroken && c.prod !== latest;
  const canToggleFault = latest !== c.prod;

  let hint: string;
  if (canPublish) {
    hint = `Next step: publish v${V2} of ${selected} to the registry.`;
  } else if (canDeployTest) {
    hint = latestBroken
      ? `v${latest} is flagged as broken — deploying to Test will fail validation. Try it, then remove the fault and retry.`
      : `Next step: deploy v${latest} to Test — smoke tests must pass there before Production.`;
  } else if (rolloutActive) {
    hint = 'Rollout in progress: advance it through 5% → 95% → 100%, or roll back. Tip: inject a fault now, then advance — the health check will catch it and auto-roll back.';
  } else if (latestBroken) {
    hint = `Remove the fault from v${latest} before starting a rollout.`;
  } else if (c.prod === latest) {
    hint = `v${latest} serves 100% of production. Switch microfrontend or reset the lab to run the flow again.`;
  } else {
    hint = `v${latest} is validated in Test. Next step: start the canary rollout at 5% of production traffic.`;
  }

  return (
    <div>
      <div className="page-header">
        <h2>Microfrontends</h2>
        <p>
          How large frontend organizations ship independently: separately versioned microfrontends,
          a host shell that composes them at runtime, and a registry that controls which version
          each environment — and each percentage of users — sees.
        </p>
      </div>

      <p style={{ marginBottom: '1.5rem' }}>
        <Link to="/pipeline" style={{ color: 'var(--accent)' }}>
          Next: step through the full Allegro deployment pipeline →
        </Link>
      </p>

      <section className="section">
        <h3>Why microfrontends?</h3>
        <p>
          Large platforms often render their entire frontend through a single web app developed
          by 100+ teams. Microfrontends let each team version, validate, and deploy its own slice
          independently — the host shell composes everything at runtime.
        </p>
        <table className="table">
          <thead>
            <tr><th>Aspect</th><th>Monolithic frontend</th><th>Microfrontends</th></tr>
          </thead>
          <tbody>
            <tr><td>Deployment</td><td>All teams share one release train</td><td>Each team deploys independently</td></tr>
            <tr><td>Versioning</td><td>One version for the whole app</td><td>Per-component versions in a registry</td></tr>
            <tr><td>Failure isolation</td><td>One bad deploy affects everyone</td><td>Canary + rollback per component</td></tr>
            <tr><td>Cost</td><td>Simple to build and operate</td><td>Registry, routing, observability, version-matrix testing</td></tr>
          </tbody>
        </table>
      </section>

      <section className="section">
        <h3>Version registry & runtime composition</h3>
        <p>
          Independent deployment only works if the host resolves versions <em>at runtime</em> — not
          at build time. Each team publishes immutable versions; the shell fetches an environment
          manifest and routes each user to a version.
        </p>
        <CodeBlock
          title="Host-shell version resolution (simplified)"
          code={`// 1. Each microfrontend team publishes immutable versions
registry.publish('market-panel', '2.0.0', {
  url: 'https://cdn.example.com/market-panel@2.0.0/remoteEntry.js',
});

// 2. The host shell fetches the manifest for the environment
const manifest = await fetch('/registry/production.json').then(r => r.json());
// { 'market-panel': { stable: '1.0.0', candidate: '2.0.0', rollout: 5 } }

// 3. At runtime, the shell decides which version each user gets
const m = manifest['market-panel'];
const version = Math.random() * 100 < m.rollout ? m.candidate : m.stable;
const MarketPanel = await import(versionUrl(version));`}
        />
        <table className="table">
          <thead>
            <tr><th>Stage</th><th>Traffic on new version</th><th>What happens</th></tr>
          </thead>
          <tbody>
            <tr><td>Published</td><td>0%</td><td>Artifact sits in the registry, no users yet</td></tr>
            <tr><td>Canary</td><td>5%</td><td>Health checks and error budget monitored</td></tr>
            <tr><td>Broad rollout</td><td>95%</td><td>Catches scale-dependent issues</td></tr>
            <tr><td>Complete</td><td>100%</td><td>Old version kept warm for instant rollback</td></tr>
          </tbody>
        </table>
      </section>

      <section className="section">
        <h3>Interactive lab: ship v2.0.0 safely</h3>
        <p>
          Run the full release flow for one microfrontend: publish → validate in Test → canary at 5%
          → advance to 95% → 100%. Inject a fault at any point to watch validation and health checks
          protect Production. The other microfrontend keeps running untouched — that is independent
          deployment.
        </p>
        <DemoCard label="Microfrontend deployment lab">
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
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
            <span style={{ alignSelf: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              ← select the microfrontend to release
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <button className="btn" disabled={!canPublish} onClick={() => dispatch({ type: 'PUBLISH', name: selected })}>
              Publish v2.0.0 to registry
            </button>
            <button className="btn" disabled={!canDeployTest} onClick={() => dispatch({ type: 'DEPLOY_TEST', name: selected })}>
              Deploy latest to Test
            </button>
            <button className="btn" disabled={!canStartRollout} onClick={() => dispatch({ type: 'START_ROLLOUT', name: selected })}>
              Start rollout (canary 5%)
            </button>
            <button className="btn" disabled={!rolloutActive} onClick={() => dispatch({ type: 'ADVANCE_ROLLOUT', name: selected })}>
              Advance rollout
            </button>
            <button className="btn btn-secondary" disabled={!rolloutActive} onClick={() => dispatch({ type: 'ROLLBACK', name: selected })}>
              Rollback
            </button>
            <button className="btn btn-secondary" onClick={() => dispatch({ type: 'RESET' })}>
              Reset lab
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
              checked={latestBroken}
              onChange={() => dispatch({ type: 'TOGGLE_FAULT', name: selected })}
            />
            Inject fault into v{latest} (simulate a broken build)
          </label>

          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            💡 {hint}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <div>
              <div className="demo-label">Version registry</div>
              {c.registry.map((v) => (
                <div key={v} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                  <Badge type="info">v{v}</Badge>
                  {v === c.prod && <Badge type="success">stable</Badge>}
                  {c.broken.includes(v) && <Badge type="error">fault</Badge>}
                </div>
              ))}
            </div>
            <div>
              <div className="demo-label">Test environment</div>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                {c.test !== null ? <Badge type="success">v{c.test} validated</Badge> : <Badge type="warning">empty</Badge>}
                {c.test !== null && c.broken.includes(c.test) && <Badge type="error">fault</Badge>}
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                New versions must pass smoke tests here before Production.
              </p>
            </div>
            <div>
              <div className="demo-label">Production</div>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <Badge type="success">v{c.prod} · {c.candidate !== null ? 100 - c.rollout : 100}%</Badge>
                {c.candidate !== null && (
                  <Badge type={c.broken.includes(c.candidate) ? 'error' : 'warning'}>
                    v{c.candidate} · {c.rollout}%
                  </Badge>
                )}
              </div>
              <div style={{ height: '8px', background: 'var(--code-bg)', borderRadius: '999px', overflow: 'hidden', marginTop: '0.5rem' }}>
                <div
                  style={{
                    width: `${c.rollout}%`,
                    height: '100%',
                    background: c.candidate !== null && c.broken.includes(c.candidate) ? 'var(--error)' : 'var(--accent)',
                    transition: 'width 0.3s',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="demo-label">Host shell — what users see</div>
          <HostShellPreview name="MarketPanel" c={state.components.MarketPanel} />
          <HostShellPreview name="OfferCard" c={state.components.OfferCard} />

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
          <li>
            <strong>Runtime vs build-time integration.</strong> Independent deploys require runtime
            resolution — Module Federation, import maps, or a manifest-driven loader. Build-time
            composition couples all teams into one release.
          </li>
          <li>
            <strong>Versioning & contracts.</strong> Microfrontends talk through backward-compatible
            APIs and events — a v2 component must work with a host still on v1.
          </li>
          <li>
            <strong>Shared dependencies.</strong> React and the design system load once as singletons,
            otherwise every microfrontend ships its own copy.
          </li>
          <li>
            <strong>Rollback is a routing change,</strong> not a redeploy — flip the manifest back and
            the previous version serves traffic again in seconds.
          </li>
          <li>
            <strong>Observability per version.</strong> Error rates and Web Vitals are split by version
            so a canary can be judged on real data before advancing.
          </li>
          <li>
            <strong>Trade-offs.</strong> Operational complexity, a version matrix to test, and the need
            for a shared design system to keep UX consistent across teams.
          </li>
        </ul>
      </section>
    </div>
  );
}
