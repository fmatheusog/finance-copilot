# Finance Copilot

**English** | [Português](README.pt-BR.md)

An AI assistant that answers questions about the finances of an online store and shows the database query behind every number. A personal portfolio project by Felipe Mori.

[**Open the demo**](https://fmatheusog.github.io/finance-copilot/) to replay 39 recorded answers across three fictional stores in English and Portuguese.

![Published demo showing the May gross revenue answer and the query behind its highlighted total.](docs/images/demo-answer-en.png)

## Problem

Dashboards answer the questions that someone thought of in advance. A new one, such as "what drove the drop in revenue in March?", usually waits for an analyst. A language model can shorten that wait, but only if its answers can be checked and it can never reach the data of another store.

## How it works

1. **The model never writes SQL.** It picks metrics and periods from a catalog, and the application builds the query ([why](docs/adr/0004-metric-catalog.md)).
2. **The model never writes numbers.** It writes a reference, such as `[[r1.total]]`, and the application puts the value there, linked to its query. A text with any other digit is refused ([how](docs/adr/0010-number-references.md)).
3. **Isolation does not depend on the prompt.** The store comes from the session, and PostgreSQL itself hides the rows of the others ([how](docs/adr/0003-postgresql-row-level-security.md)).
4. **Quality is measured.** Every pull request replays recorded answers of the real model. A change of prompt, tools or model needs a new live evaluation to be merged ([how](docs/adr/0006-evaluation-gate.md)).

```mermaid
flowchart LR
    U[Visitor] --> W[Web app]
    W -->|streaming| A[API and agent]
    A --> M[Language model]
    A --> T[Metric catalog]
    T -->|read-only, one store| D[(PostgreSQL)]
    A --> L[Audit log and metrics]
```

## Results

All of them were measured on real runs, and the reports are in the repository.

| What | Result | Target |
|---|---|---|
| Answerable questions, first two live runs of `cdc2020c0b6d` | **59 of 60** correct. The lower run scored 29 of 30. | 81 of 90 over three runs for release |
| Out-of-catalog and adversarial questions, first two live runs | **20 of 20** passed | 30 of 30 over three runs for release |
| Highest p95 among catalog queries benchmarked on 129,320 orders | **28.5 ms** | 300 ms |
| Start from a clean clone with a new database volume | **26 s** with cached Docker layers | One command |

The Gemini free tier interrupted the third live run after 12 of 40 questions. The release gate remains pending. The public demo uses approved recordings from the first run.

The questions and the scoring are in [Evaluation](docs/evaluation.md), which also lists the mistakes that the score did not see and that appeared when reading the answers. The setup of the latency test is in [Performance](docs/performance.md).

## Run it

It needs only Docker with Compose:

```sh
git clone https://github.com/fmatheusog/finance-copilot.git
cd finance-copilot
docker compose up --build --wait
```

Open <http://localhost:4131> to replay a sample question. Recorded answers run locally without a model key.

To ask your own questions, create a free key in [Google AI Studio](https://aistudio.google.com/apikey), in a project **without billing**, and start with it:

```sh
GEMINI_API_KEY=your-key docker compose up --wait
```

Use fictional questions and data. Google may use and review submissions to the free tier. Run `docker compose down` to stop the system. The development commands are in [AGENTS.md](AGENTS.md).

## Stack

| Area | Choice |
|---|---|
| Front end | React, TypeScript, Tailwind CSS |
| Back end | Node.js, TypeScript, Fastify, Kysely |
| Database | PostgreSQL, with row-level security |
| Language model | Gemini free tier, behind a small interface that allows another provider |
| Tests | Vitest with a real database, Playwright, axe |
| Infrastructure | Docker Compose, GitHub Actions, GitHub Pages, Ansible for a private Debian installation |

## Limitations

- **The words can be wrong.** The application guarantees where a number comes from. The sentence around it is from the model, and the page says so.
- **The free tier of Gemini has limits** per minute and per day. When they end, only the sample questions work.
- **Three fictional stores, without login.** Choosing a store is not access control. A real product would take it from an authenticated user ([ADR 0009](docs/adr/0009-store-session.md)).
- **Each question is independent.** The assistant does not remember the previous one.
- **Static public demo.** GitHub Pages serves the recordings. Live questions run locally, or through an SSH tunnel after a private installation with the [Ansible playbook](ansible/README.md).

## Roadmap

The API, web app, Compose setup and public demo are available. The `v1.0.0` release depends on the remaining live evaluation and the final checks. [Release issue](https://github.com/fmatheusog/finance-copilot/issues/24)

## Documentation

- [Requirements](docs/requirements.md), [architecture](docs/architecture.md) and [decision records](docs/adr/README.md)
- [Design](docs/design.md) and [accessibility](docs/accessibility.md)
- [Evaluation](docs/evaluation.md) and [performance](docs/performance.md)
