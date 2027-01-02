# Architecture

This document describes the intended design of the first version. The reasons behind each choice are in the [decision records](adr/README.md).

## Overview

The local system is complete. The public demo has only the web app and a set of files.

```mermaid
flowchart LR
    subgraph local [Local system]
        V[Visitor] --> W[Web app]
        W -->|questions| API[API]
        API -->|event stream| W
        API --> AG[Agent loop]
        AG --> P[Model provider interface]
        P --> G[Gemini]
        P --> R[Recorded model turns]
        AG --> C[Metric catalog]
        C -->|query role| DB[(PostgreSQL)]
        API -->|audit role| AU[(Audit log)]
    end
    subgraph pages [Public demo on GitHub Pages]
        DV[Demo visitor] --> DW[Web app]
        DW --> EV[Exported event files]
    end
    R -.->|export command| EV
```

The audit log lives in the same PostgreSQL instance, in a separate schema and behind a separate role.

## Repository layout

| Path | Responsibility |
|---|---|
| `apps/web` | React interface, used by both the local system and the demo |
| `apps/api` | HTTP, session, streaming, usage limits and audit log |
| `packages/contracts` | Schemas and types shared by the web app and the API |
| `packages/agent` | Agent loop, tools, model providers and number check; does not know about HTTP |
| `packages/metrics` | Metric catalog, query building and the only access to store data; does not know about HTTP or the model |
| `packages/evals` | Evaluation questions, runner, recordings and reports |
| `db` | Migrations, roles, policies and the dataset generator |
| `compose.yaml` | The local system |
| `ansible` | Installation on a server, and its test |

The agent is a package, and not part of the API, because the evaluation runs it without HTTP.

## Life of a question

```mermaid
sequenceDiagram
    participant W as Web app
    participant A as API and agent
    participant M as Model
    participant D as PostgreSQL
    W->>A: Choose store
    A-->>W: Signed session cookie
    W->>A: Question and language
    A->>A: Read store from session, check limits
    A->>M: Question and available tools
    M-->>A: Tool call with metric, period and filters
    A->>A: Validate against the catalog
    A->>D: Parameterized query as the query role
    D-->>A: Rows of the selected store only
    A-->>W: Step and result
    A->>M: Result
    M-->>A: Final text with references to numbers
    A->>A: Replace references, reject other digits
    A-->>W: Answer with checked numbers
```

The final text is sent only after its numbers are checked. Steps and query results are streamed as they happen, so the visitor is not left waiting in front of an empty screen.

The browser sends the question with `fetch` and a POST request, and reads the response as server-sent events. Errors found before the stream starts use HTTP status codes; later errors arrive as an event. Every stream ends with a `done` or `error` event, so a cut connection is never mistaken for a complete answer. The browser does not reconnect by itself, because that would ask the model again.

## Agent tools

| Tool | Purpose |
|---|---|
| `query_metric` | Return one metric for a period, optionally grouped and filtered |
| `compare_periods` | Return a metric for two periods, with the difference per segment already calculated |
| `finish` | End with an outcome (answered, partly answered or declined), the interpretation used and the final text |

The catalog, with metrics, dimensions and the available dates, is part of the system prompt. It is small, and sending it avoids one model call per question.

The model never does arithmetic. Differences and percentages are calculated by the tools and returned as part of the result.

The loop has a fixed limit of tool calls per question. When it is reached, the assistant shows the data collected so far.

## Trust boundaries

Everything the model produces is treated as untrusted input. So is text that comes from the database, because it is sent to the model.

| Threat | Control | Where it is proven |
|---|---|---|
| Prompt injection asking for another store's data | The store comes from the session, is never a tool parameter, and is enforced by row-level security | [isolation](../packages/metrics/src/isolation.db.test.ts), [agent](../packages/agent/src/answer-question.db.test.ts): "a model that tries to leave its store", [API](../apps/api/src/app.db.test.ts): "the store of the session", [browser](../e2e/src/system.spec.ts): "each store answers with its own numbers" |
| Invalid or malicious tool arguments | Schema validation and an allowlist of metrics, dimensions and filter values | [agent](../packages/agent/src/answer-question.db.test.ts): "a model that tries to leave its store", [metrics](../packages/metrics/src/query-metric.db.test.ts): "requests that cannot be answered" |
| Writing or deleting data | The query role can only read | [isolation](../packages/metrics/src/isolation.db.test.ts): "roles" and "PostgreSQL catalog" |
| Expensive queries | Statement timeout, limited period and limited number of groups | [timeout](../packages/metrics/src/with-store.db.test.ts), [metrics](../packages/metrics/src/query-metric.db.test.ts): "requests that cannot be answered" |
| Invented numbers | The model writes references, and the application fills in the values | [references](../packages/agent/src/references.test.ts): "checkText", [agent](../packages/agent/src/answer-question.db.test.ts): "numbers" |
| Script, link or image in the model's text | The text is rendered as plain paragraphs, without HTML, links or images | [page policy](../apps/api/src/web-app.test.ts), [browser](../e2e/src/system.spec.ts): "HTML and links of the model are only text" |
| Another site or device using the local API and its quota | Ports open only on the machine itself, also when installed with Ansible; requests with an unknown `Host` or `Origin` are refused | [API](../apps/api/src/app.db.test.ts): "requests from other websites", ports in [compose.yaml](../compose.yaml) |
| Quota exhaustion | Limits for question length, questions per session, answers at the same time and logical model calls per day. The daily counter lives in memory and excludes SDK retries. The provider applies its own quota. | [limits](../apps/api/src/usage-limits.test.ts), [API](../apps/api/src/app.db.test.ts): "limits" |
| Error messages that reveal internals | The browser receives a code and a question identifier; details stay in the logs | [API](../apps/api/src/app.db.test.ts): "never shows the details of an unexpected error", [Gemini](../packages/agent/src/providers/gemini.test.ts): "never includes the key or the original message in an error" |
| Key or personal text in a published recording | The exporter uses recorded questions from the evaluation set and an allowlist of fields. CI scans the repository for secrets. | [recording schema](../packages/agent/src/providers/recorded.ts), [replay](../packages/evals/src/replay.eval.test.ts), secret scanning in [CI](../.github/workflows/ci.yml) |
| Model key exposed in CI | CI uses scripted or recorded responses | No job in [CI](../.github/workflows/ci.yml) requests the model key |
| Compromised dependency or action | Frozen lockfile, no install scripts by default, actions pinned by commit, dependency and secret scanning | `allowBuilds` in [pnpm-workspace.yaml](../pnpm-workspace.yaml), jobs `checks` and `security` in [CI](../.github/workflows/ci.yml) |

Choosing a store is not access control, because there is no login. See [ADR 0009](adr/0009-store-session.md).

On a server with Docker older than version 28, as in Debian 13, a machine on the same network segment can still reach the containers by adding a route to their internal addresses. The [limits of the installation](../ansible/README.md#limits) say what to do.

## When something fails

| Failure | Behavior |
|---|---|
| Provider down or out of quota | Free questions are paused with a clear message; sample questions keep working |
| Number check fails twice | The text is discarded, and the chart or table is shown with an explanation |
| Query times out | The step is marked as failed and the visitor is asked to narrow the period |
| Visitor disconnects or changes store | The agent loop, the model call and the query are canceled |
| Audit entry cannot be written | The answer is still delivered, and the failure is logged as an error |

## Observability

Each question has an identifier that appears in logs, in the audit log and in the interface. The main measurements are time per step, tool calls per question, tokens used, provider errors and rate of failed number checks. The log has them for each question, and `GET /metrics` has the totals in the format of Prometheus.

Each question creates one audit entry when it ends, also when it is canceled, with the question, tool calls and outcome. A command run by the owner role deletes entries older than 30 days. Docker Compose runs it at every start, and the Ansible playbook also schedules it daily. The API never receives the owner password. Application logs do not contain the text of questions.
