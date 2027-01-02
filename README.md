# Finance Copilot

**English** | [Português](README.pt-BR.md)

An AI assistant that answers questions about an online store's finances in plain language and shows where every number came from.

> **Status:** planning. Nothing is implemented yet; this README describes the intended design.

## Problem

Dashboards answer the questions someone thought of in advance. A new question, such as "which payment methods drove the revenue drop in March?", usually means waiting for an analyst. A language model can shorten that wait, but only if its answers can be checked and it can never reach another store's data.

## Principles

1. **Verifiable answers.** Every number links to the query that produced it.
2. **The model never writes SQL.** It picks from a catalog of defined metrics, and the application builds the query ([why](docs/adr/0004-metric-catalog.md)).
3. **Security outside the prompt.** Read-only access and isolation between stores are enforced by the database, not by instructions to the model ([how](docs/adr/0003-postgresql-row-level-security.md)).
4. **Measured quality.** Every pull request replays recorded model responses. Changing the prompt, tools or model also requires a passing live evaluation before merge ([how](docs/adr/0006-evaluation-gate.md)).
5. **Zero cost by design.** The public demo is a static site with answers recorded from real runs, and says so on screen. The full system, with the live model, runs locally with one command. Without an API key, it runs with recorded answers.

## Documentation

- [Requirements](docs/requirements.md)
- [Architecture](docs/architecture.md)
- [Design](docs/design.md)
- [Evaluation](docs/evaluation.md)
- [Performance](docs/performance.md)
- [Decision records](docs/adr/README.md)

## Planned architecture

```mermaid
flowchart LR
    U[User] --> W[Web app]
    W -->|streaming| A[API and agent]
    A --> M[Language model]
    A --> T[Query tools]
    T -->|read-only, per store| D[(PostgreSQL)]
    A --> L[Audit log and metrics]
    E[Evaluation suite in CI] --> A
```

## Planned scope

- **Front end:** chat with live steps, charts inside the conversation, the query behind each number
- **Back end:** agent with tools, metric catalog, isolation between stores, audit log
- **Infrastructure:** containers, CI, Ansible playbook tested in CI, structured logs and metrics

**Out of scope:** changing financial data, financial advice, and real customer data. All data will be fictional, and simpler than that of a real store: for example, each order has a single product category.

## Stack

| Area | Choice |
|---|---|
| Front end | React, TypeScript, Tailwind CSS, shadcn/ui |
| Back end | Node.js, TypeScript, Fastify |
| Database | PostgreSQL |
| Language model | Gemini free tier, behind a replaceable provider interface |
| Infrastructure | Docker Compose, GitHub Actions, GitHub Pages for the demo, Ansible playbook tested in CI against a container (no server is running) |

## Run locally

With Docker and Compose installed, start the app and its fictional PostgreSQL dataset from the repository root.

```sh
docker compose up --build --wait
```

Open <http://localhost:4131> and select a recorded sample. The local system can replay samples without a Gemini key.

## Roadmap

- [x] **Planning:** requirements, architecture and first decision records
- [ ] **Foundation:** repository structure, CI, database, fictional dataset and isolation between stores
- [ ] **Metrics:** catalog and query API
- [ ] **Agent:** tools, streaming and number check
- [ ] **Web app:** chat, charts, steps and visible queries
- [ ] **Evaluation:** question set, replay and live runs, merge gate
- [ ] **Hardening:** usage limits, monitoring, security and accessibility review
- [ ] **Release:** one-command local setup, Ansible playbook tested in CI, static demo
