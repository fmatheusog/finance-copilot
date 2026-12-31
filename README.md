# Finance Copilot

**English** | [Português](README.pt-BR.md)

An AI assistant that answers questions about financial data in plain language and shows where every number came from.

> **Status:** planning. Nothing is implemented yet; this README describes the intended design.

## Problem

Dashboards answer the questions someone thought of in advance. A new question, such as "why did revenue drop in March?", usually means waiting for an analyst. A language model can shorten that wait, but only if its answers can be checked and it can never reach another customer's data.

## Principles

1. **Verifiable answers.** Every number links to the query that produced it.
2. **Security outside the prompt.** Read-only access and tenant isolation are enforced by the database, not by instructions to the model.
3. **Measured quality.** A set of questions with known answers runs in CI, and a drop in quality blocks the merge.
4. **Zero cost by design.** The public demo uses a free model tier with no billing enabled, limits usage per visitor and falls back to recorded answers for sample questions.

## Planned architecture

```mermaid
flowchart LR
    U[User] --> W[Web app]
    W -->|streaming| A[API and agent]
    A --> M[Language model]
    A --> T[Query tools]
    T -->|read-only, per tenant| D[(PostgreSQL)]
    A --> L[Audit log and metrics]
    E[Evaluation suite in CI] --> A
```

## Planned scope

- **Front end:** streaming chat, charts inside the conversation, a view of each step the agent took
- **Back end:** agent with tools, query validation, tenant isolation, history and audit log
- **Infrastructure:** containers, infrastructure as code, CI/CD, quota and latency monitoring

**Out of scope:** changing financial data, financial advice, and real customer data. All data will be fictional.

## Stack

| Area | Choice |
|---|---|
| Front end | React, TypeScript, Tailwind CSS, shadcn/ui |
| Back end | Node.js, TypeScript |
| Database | PostgreSQL |
| Language model | Gemini free tier, behind a replaceable provider interface |
| Infrastructure | Docker Compose on a single VPS, provisioned with Ansible |

## Roadmap

- [ ] Requirements, architecture and first decision records
- [ ] Data model, fictional dataset and tenant isolation
- [ ] Agent answering questions with traceable queries
- [ ] Evaluation suite running in CI
- [ ] Web app with streaming and charts
- [ ] Deployment, monitoring and public demo
