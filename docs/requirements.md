# Requirements

## Context

Finance Copilot answers questions about the finances of an online store. Three fictional stores act as tenants, each with its own orders, payments and refunds.

## Users

| User | Needs |
|---|---|
| **Store manager** | Ask a question in plain language and trust the answer |
| **Demo visitor** | Understand the project in a few minutes, without creating an account |
| **Maintainer** | Know whether a change made the answers better or worse |

## First version

### Functional requirements

| ID | Requirement |
|---|---|
| F1 | The visitor picks one of the fictional stores and asks questions about it, in English or Portuguese |
| F2 | The answer is streamed and combines text with a chart or table |
| F3 | Every number in the answer can be traced to the query that produced it |
| F4 | The visitor can see each step the agent took |
| F5 | The assistant compares two periods and shows which segments contributed most to the change |
| F6 | When the catalog cannot answer a question, the assistant says so and suggests what it can answer |
| F7 | Sample questions have recorded answers, clearly labeled as recorded |

### Metrics and dimensions

| Metric | Definition |
|---|---|
| Gross revenue | Sum of approved payments |
| Refunds | Sum of refunded amounts, by refund date |
| Net revenue | Gross revenue minus refunds |
| Approval rate | Approved payments divided by attempted payments |
| Average order value | Gross revenue divided by orders with an approved payment |

Every metric can be filtered by period. Dimensions are payment method, sales channel and product category; the catalog states which ones are valid for each metric.

### Quality requirements

The numbers below are initial targets, to be revised once there is something to measure.

| ID | Area | Target |
|---|---|---|
| Q1 | Isolation | No request can read data from a store other than the selected one, even if the model is manipulated |
| Q2 | Correctness | At least 90% of the evaluation questions answered correctly |
| Q3 | Refusal | Every out-of-catalog question in the evaluation set is declined instead of guessed |
| Q4 | Latency | Metric queries under 300 ms at the 95th percentile, measured locally on the full dataset |
| Q5 | Cost | No service that can charge for usage |
| Q6 | Availability | Sample questions keep working when the model provider is down or out of quota |
| Q7 | Accessibility | WCAG 2.2 level AA; every chart has an equivalent table |

## Out of scope

- Changing financial data
- Financial advice and forecasts
- Real customer data
- User accounts, uploads and connections to external systems
- Saved conversation history (candidate for a later version)

## Risks

| Risk | Response |
|---|---|
| The free model tier shrinks or ends | Replaceable provider and recorded answers ([ADR 0005](adr/0005-model-provider.md)) |
| The model presents a correlation as a cause | Answers describe which segments changed and do not claim why |
| The model writes a number that no query returned | Numbers are checked against query results before the answer is final |
| Visitors type personal information | A notice next to the input explains that questions are sent to a third party that may use them |
| Scope grows | Anything outside the first version becomes an issue, not a change to the current milestone |
