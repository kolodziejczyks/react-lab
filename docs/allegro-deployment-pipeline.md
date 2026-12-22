# Allegro's microfrontend deployment pipeline

Study notes based on Allegro's public engineering writing:
[How we achieved independent deployments in a micro-frontend architecture](https://blog.allegro.tech/2026/08/how-we-achieved-independent-deployments-in-a-micro-frontend-architecture.html)
(blog.allegro.tech).

## Context

- **opbox-web** renders Allegro's entire frontend and runs on Kubernetes across several environments.
- More than **120 development teams** ship changes into it — without coordinating releases.
- Independent deployment comes from **versioned dependencies + a central registry + strict
  environment promotion**, not from a shared release train.

## Version types (published to Artifactory via GitHub Actions)

| Type | Example | Purpose |
| --- | --- | --- |
| Snapshot | `1.0.0-snapshot.1` | Development testing; expires after 30 days |
| Beta | `1.0.0-beta.1` | A/B testing alternative implementations |
| Full | `1.0.0` | Production-ready; published automatically on merge to `main` |

## The flow

### 1. Publish a new version

Developer merges to `main` → GitHub Actions builds the package → published to **Artifactory**
as an immutable, versioned artifact.

### 2. Install & enable in a VTE (Virtual Test Environment)

- Developer installs the version via the **Developer Portal** (built on Backstage).
- The **Dependencies Registry** sends a message through **Hermes** (asynchronous message broker)
  to all **opbox-web** instances.
- Instances matching the environment download the version from Artifactory and load it into
  memory; the developer then enables it in the VTE.
- Runtime dynamic loading raises memory usage, so it is limited to VTEs.

### 3. Add the version to the Dependencies Registry

- Developer submits the version via the Developer Portal.
- The **Dependencies Validator** checks organizational standards (monitoring, performance).
- On pass, the registry calls the **GitHub API**, triggering a workflow in the opbox-web repo:
  a new host artifact is built and deployed to the **Test** environment within minutes.

### 4. Enable across environments — in strict order

1. **Test** (allegro.pl.allegrosandbox.pl)
2. **Production 0%** — internal traffic only, no external users
3. **Production 5%** — 5% of external traffic; must soak **≥ 10 minutes**
4. **Production 95%** — full external traffic

Each step is verified with **Opbox Inspector** (confirms which version is actually served) and
monitored for errors.

### 5. Automated opbox-web deploys (3× per business day)

1. Build opbox-web with the latest registry → publish to Artifactory
2. Deploy to **sandbox**
3. Deploy to **canary 0%** → automated tests + synthetic traffic
4. Ramp **1%** → **10%**, with 10-minute monitoring windows at each step
5. If no errors: deploy to **100%** of production

On errors the pipeline **stops automatically** and notifies the on-call engineer. The canary
environment is isolated — developers cannot manage component versions there — and mirrors the
Production 95% configuration.

### 6. Cleanup & rollback

- A version can be **removed only when no environment uses it** (checked across VTE, Test,
  Production 0/5/95%).
- **Rollback = re-enable the previous version** in the affected environment — a configuration
  change, not a redeploy.

## Services

| Service | Role |
| --- | --- |
| Developer Portal (Backstage) | Central hub: versions, dashboards, error monitoring |
| Dependencies Registry | Stores dependency versions and their state per environment |
| Dependencies Validator | Validates versions against organizational standards |
| Hermes | Async message broker; notifies opbox-web instances of changes |
| Artifactory | Artifact repository for versioned packages |
| opbox-web | Host shell rendering the frontend; runs on Kubernetes |
| GitHub Actions | CI/CD workflows (publish, rebuild, deploy) |
| Opbox Inspector | Verifies which version each environment serves |

## Environments

| Environment | Purpose |
| --- | --- |
| VTE | Virtual Test Environment; dynamic loading for developer verification |
| Test | allegrosandbox; first promotion step after registry admission |
| Production 0% | Internal users only |
| Production 5% | Canary slice of external traffic; ≥10 min soak |
| Production 95% | Full external traffic |
| Canary | Isolated pre-production validation for automated host deploys |

## Key takeaways

- **Immutable, versioned artifacts** make any version instantly re-deployable.
- **A central registry + validator** decouple "code merged" from "version allowed to run".
- **Strict promotion order with soak windows** catches errors before they reach everyone.
- **Rollback is a configuration change** (re-enable the previous version), not a rebuild.
- **Automation with synthetic traffic** (canary 0% → 1% → 10%) guards the host shell itself.
- **Runtime loading has costs** (memory) — dynamic loading is limited to VTEs; higher
  environments get a rebuilt host artifact.

## Try it

The app includes an interactive step-through of this flow: the **Delivery Pipeline** page
(sidebar → Architecture).
