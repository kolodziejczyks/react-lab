# Allegro's microfrontend deployment pipeline

Study notes verified against the primary source — Allegro's engineering article:
[How we achieved independent deployments in a micro-frontend architecture](https://blog.allegro.tech/2026/08/how-we-achieved-independent-deployments-in-a-micro-frontend-architecture.html)
(blog.allegro.tech, 2026-08-03, author: piotr.fryga). Full local copy: `C:\code\allegro-notes\`.

## Context

- **opbox-web** renders Allegro's entire frontend and runs on Kubernetes across several environments.
- **1206 dependencies** (each an independent npm package) maintained by **126 teams**:
  - *Components* render UI fragments (page header, offers list);
  - *Plugins* deliver raw JS or top/bottom-of-DOM fragments (tracking scripts, GDPR modal);
  - *Services* provide client-side communication scripts (e.g. a pub-sub cart counter).
- Before this project: manual **release trains** twice a day, run by an on-duty Opbox engineer —
  all authors had to attend, one error blocked everyone, rollbacks blocked the whole train.
- Attempt #1 (FaaS/serverless components) failed on network overhead and was rolled back by Q2 2024.
- The winning idea grew out of **A/B testing**: opbox-web already switched component versions per
  user group at render time — deployments could reuse that mechanism. Project started Q3 2024;
  the journey took ~2 years.

## Two deployment layers: services vs dependencies

Everything in this document so far describes **dependency deployments** — microfrontend
components shipping independently through the registry. Allegro also deploys **services**
(opbox-web itself, backend services like Hermes) through a separate, automated pipeline:

| | Dependency deployment | Service deployment |
| --- | --- | --- |
| What ships | One component version (npm package) | A whole service artifact (opbox-web, Hermes module) |
| Trigger | Developer, via Developer Portal | Automated schedule (opbox-web: 3×/business day) |
| Path | Registry → Test → Prod 0% → 5% (≥10 min) → 95% | Build → sandbox → canary 0% → 1% → 10% → 100% |
| Rollback | Re-enable previous version (instant) | Redeploy previous service artifact via the pipeline |
| In the app | The 9-stage stepper on the Pipeline page | The "Scheduled host deploys" strip |

### Service deployment in practice: Hermes as a case study

Hermes is a set of independently deployable **stateless** services — a good example of the
service layer (local docs: `C:\code\hermes\docs\docs\deployment\`):

- **Modules**: `hermes-frontend` (REST publishing), `hermes-consumers` (push delivery),
  `hermes-management` (+ Console SPA). Each is stateless → scale horizontally, ideally one
  module per host.
- **Hard dependencies**: Kafka + ZooKeeper (best practice: separate hosts, so Hermes never
  takes them down with it); Schema Registry for Avro topics.
- **Packaging**: Gradle `distZip` per module (`./gradlew distZip -Pdistribution`) — exactly the
  command our Docker builds ran. Modules are also published to **Maven Central**
  (`pl.allegro.tech.hermes:hermes-frontend` etc.), which is how Allegro extends them as Spring
  Boot dependencies for their internal deployment (authorization, lifecycle hooks).
- **Configuration**: Spring Boot externalized config — YAML via `SPRING_CONFIG_LOCATION` or
  `HERMES_<module>_OPTS`, plus `JAVA_OPTS` (G1 GC, ≥1 GB heap advised). Console is a NodeJS SPA
  with a mandatory `config.json`.
- **Our local run** was a miniature service deployment: `docker compose` built the module
  images (the distZip step) and started all modules + Kafka/ZK — but without the canary stages,
  monitoring windows, and safety gates of a real service pipeline.

## Core idea

- Every new version is **disabled by default** — traffic keeps flowing through the previous
  version until the owner explicitly enables the new one in the Developer Portal.
- Enabling/disabling is instant (a registry change), so **rollback = re-enable the previous version**.
- Old versions can be removed later; once removed, a version **cannot be re-enabled** anywhere.

## Version types (published to Artifactory via GitHub Actions)

| Type | Example | Purpose |
| --- | --- | --- |
| Snapshot | `1.0.0-snapshot.1` | Default type; development-environment testing only; expires after 30 days |
| Full | `1.0.0` | Production-ready; published automatically on merge to `main` |
| Beta | `1.0.0-beta.1` | A/B testing alternative implementations |

## The flow

### 1. Publish a new version

Developer merges to `main` → GitHub Actions builds the package → published to **Artifactory**
as an immutable, versioned artifact.

### 2. Install & enable in a VTE (Virtual Test Environment)

- Developer installs the version via the **Developer Portal** in their VTE (assigned per team/developer).
- The **Dependencies Registry** publishes a message via **Hermes** to a topic that **every
  opbox-web instance listens to**; an instance whose environment matches downloads the version
  from Artifactory and loads it into memory — live within seconds.
- Enabling publishes another Hermes message; opbox-web switches the active version and disables
  the old one.
- Trade-off: runtime loading grows memory (Node.js cannot easily free imported modules) →
  **dynamic loading is VTE-only**. Each VTE runs a single opbox-web instance, and a restart
  reverts to the initial registry state, so no startup-fetching logic was needed.

### 3. Add the version to the Dependencies Registry

- Via Developer Portal; the **Dependencies Validator** checks org standards in real time
  (monitoring configured, no negative performance impact on opbox-web).
- On pass, the registry calls the **GitHub API** → a workflow in the opbox-web repo builds a new
  artifact and deploys it to **Test** (allegro.pl.allegrosandbox.pl) within minutes.
- **On Production, the version only becomes enable-able after the next automated opbox-web
  deployment** (3× per business day).

### 4. Enable across environments — strict order

1. **Test** — first externally visible environment (allegrosandbox).
2. **Production 0%** — internal network only; strictly isolated from other production instances.
3. **Production 5%** — 5% of external traffic; must stay enabled **≥ 10 minutes** before proceeding.
4. **Production 95%** — the remaining 95% of traffic, i.e. full production.

Verification: production environments are reached via the production URL plus an HTTP header;
**Opbox Inspector** confirms which environment served the page and which component version was
rendered. All registry changes are **audited** — history is visible in the Developer Portal.

### 5. Automated opbox-web deployments (3× per business day)

GitHub Actions workflow, 6 steps:

1. **Build and publish** — opbox-web with the latest registry, re-verified, published to Artifactory.
2. **Deploy to sandbox** (allegrosandbox).
3. **Deploy to Canary 0%** → automatic tests on the critical path + **8 minutes of synthetic
   traffic** (response latency, rendering times).
4. **Canary at 1%** — 10-minute monitoring window; auto-advance if clean.
5. **Canary at 10%** — another 10-minute monitoring window.
6. **Deploy to Production (100%)** — developers are auto-notified; their new dependency versions
   become available for activation on Production 0% / ~5% / ~95%.

- **Canary** is isolated: developers cannot manage component versions there; it mirrors the
  Production 95% configuration.
- **Safety gates**: before every deployment step the workflow checks for reported outages and
  allowed deployment hours. The pipeline is continuously monitored — on any error or metric
  threshold breach it **stops automatically and notifies the Opbox on-call engineer**, who decides
  whether to rerun from the stopped step.

### 6. Errors monitoring

- Per-project **Developer Portal dashboards**: Grafana (traffic volume, rendering latencies,
  usage by page URL), Kibana logs, Sentry errors (client- and server-side).
- **Alerting policy**: rendering errors route **directly to the responsible team's on-call**
  (previously everything went to the opbox-web on-call, who routed manually).

### 7. Cleanup

- The old version can be removed immediately after deployment or after a rollback window.
- A version can be deleted **only if no environment uses it**; once deleted it cannot be
  re-enabled anywhere.

## Services

| Service | Role |
| --- | --- |
| Developer Portal (Backstage) | Central hub: version management, dashboards, error monitoring, registry history |
| Dependencies Registry | Stores opbox-web dependency versions and their state per environment; notifies via Hermes |
| Dependencies Validator | Validates new versions against organizational standards in real time |
| Hermes | Async message broker between the registry and opbox-web instances (enable/disable notices) |
| Artifactory | Artifact repository for versioned npm packages |
| opbox-web | Host shell rendering the frontend; runs on Kubernetes across environments |
| GitHub Actions | CI/CD workflows (publish, rebuild, automated deploys) |
| Opbox Inspector | Verifies which environment/version served a page |

## Environments

| Environment | Purpose |
| --- | --- |
| VTE | Virtual Test Environment; dynamic loading for developer verification (single instance) |
| Test | allegrosandbox; first externally visible promotion step |
| Production 0% | Internal users only |
| Production 5% | Canary slice of external traffic; ≥10 min soak |
| Production 95% | Full external traffic |
| Canary | Isolated; mirrors Prod 95% config; no developer version management |

## By the numbers (at publication)

- 1206 opbox-web dependencies · 126 teams
- 371 automated opbox-web deployments
- 2408 registry operations (since April 2026) · 32 207 dynamic VTE installations (since September 2025)
- Savings: ~40 min per independent deployment + ~15 min per registry change via the portal +
  ~15 min per VTE installation → **~240 man-days saved in June 2026 alone (≈ 11 FTE)**
- Developer satisfaction: **8.7/10** ongoing experience (NPS +64), **9.7/10** migration process (NPS +87)

## Key takeaways

- **New versions are disabled by default** — enabling is instant, which makes rollback a
  configuration change rather than a redeploy.
- **Immutable, versioned artifacts** make any version instantly re-deployable.
- **A central registry + validator** decouples "code merged" from "version allowed to run".
- **Strict promotion order with soak windows** catches errors before they reach everyone.
- **Automated canary deploys** with synthetic traffic, monitoring windows, and safety gates
  protect the host shell itself.
- **Runtime dynamic loading costs memory** — Allegro limits it to VTEs; higher environments get
  a rebuilt host artifact.
- **Observability per project** (dashboards + direct on-call alerting) is what makes free
  deployment safe.

## Try it

The app includes an interactive step-through of this flow: the **Delivery Pipeline** page
(sidebar → Architecture).
