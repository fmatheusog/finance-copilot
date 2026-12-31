# Architecture

This document describes the intended design of the first version. The reasons behind each choice are in the [decision records](adr/README.md).

## Overview

```mermaid
flowchart LR
    V[Visitor] --> W[Web app]
    W -->|questions| API[API]
    API -->|event stream| W
    API --> AG[Agent loop]
    AG --> P[Model provider interface]
    P --> G[Gemini]
    P --> R[Recorded answers]
    AG --> C[Metric catalog]
    C -->|read-only role| DB[(PostgreSQL)]
    API -->|audit role| AU[(Audit log)]
```

The audit log lives in the same PostgreSQL instance, in a separate schema and behind a separate role.

## Repository layout

| Path | Responsibility |
|---|---|
| `apps/web` | React interface |
| `apps/api` | HTTP, streaming, rate limits and the agent loop |
| `packages/contracts` | Schemas and types shared by the web app and the API |
| `packages/metrics` | Metric catalog and query building; does not know about HTTP or the model |
| `packages/evals` | Evaluation questions, runner and reports |
| `db` | Migrations, roles, policies and the dataset generator |

## Life of a question

```mermaid
sequenceDiagram
    participant W as Web app
    participant A as API and agent
    participant M as Model
    participant D as PostgreSQL
    W->>A: Question and selected store
    A->>A: Check rate limits
    A->>M: Question and available tools
    M-->>A: Tool call with metric, period and filters
    A->>A: Validate against the catalog
    A->>D: Parameterized query as the read-only role
    D-->>A: Rows of the selected store only
    A-->>W: Step and result
    A->>M: Result
    M-->>A: Final text
    A->>A: Check numbers against results
    A-->>W: Verified answer
```

The final text is sent only after its numbers are checked. Steps and query results are streamed as they happen, so the visitor is not left waiting in front of an empty screen.

## Agent tools

| Tool | Purpose |
|---|---|
| `list_metrics` | Describe the available metrics, dimensions and date range |
| `query_metric` | Return one metric for a period, optionally grouped and filtered |
| `compare_periods` | Return a metric for two periods, with the difference per segment already calculated |

The model never does arithmetic. Differences and percentages are calculated by the tools and returned as part of the result.

The loop has a fixed limit of tool calls per question. When it is reached, the assistant shows the data collected so far.

## Trust boundaries

Everything the model produces is treated as untrusted input.

| Threat | Control |
|---|---|
| Prompt injection asking for another store's data | The store comes from the session, is never a tool parameter, and is enforced by row-level security |
| Invalid or malicious tool arguments | Schema validation and an allowlist of metrics and dimensions |
| Writing or deleting data | The query role can only read |
| Expensive queries | Statement timeout, limited period and limited number of groups |
| Invented numbers | Numbers in the text must match a query result; otherwise only the data is shown |
| Quota exhaustion by one visitor | Limits per visitor and a global daily limit |

## When something fails

| Failure | Behavior |
|---|---|
| Provider down or out of quota | Free questions are paused with a clear message; sample questions keep working |
| Number check fails | The text is discarded, and the chart or table is shown with an explanation |
| Query times out | The step is marked as failed and the visitor is asked to narrow the period |
| Visitor disconnects | The agent loop is canceled, to save quota |

## Observability

Each question has an identifier that appears in logs, in the audit log and in the interface. The main measurements are time per step, tool calls per question, tokens used, remaining quota and rate of failed number checks.

Audit entries store the question, tool calls and outcome for 30 days. IP addresses are used for rate limiting in memory and are not stored.
