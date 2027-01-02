# Requirements

## Context

Finance Copilot answers questions about the finances of an online store. Three fictional stores act as tenants, each with its own orders, payments and refunds.

It runs in two ways:

| | Local system | Public demo |
|---|---|---|
| How to open it | One Docker Compose command | A link to GitHub Pages |
| Questions | Free questions with a Gemini key, sample questions without one | Sample questions only |
| Answers | Live, or recorded | Recorded from real runs, with a permanent notice |
| Data | PostgreSQL | Files exported from recorded runs |

## Users

| User | Needs |
|---|---|
| **Store manager** | Ask a question in plain language and trust the answer |
| **Demo visitor** | Understand the project in a few minutes, without installing anything or creating an account |
| **Maintainer** | Know whether a change made the answers better or worse |

## First version

### Functional requirements

| ID | Requirement |
|---|---|
| F1 | The visitor picks one of the fictional stores and asks questions about it, in English or Portuguese |
| F2 | The steps of the answer are streamed as they happen; the final text appears with a chart or table once its numbers are checked |
| F3 | Every number in the answer can be traced to the query that produced it |
| F4 | The visitor can see each step the agent took |
| F5 | The assistant compares two periods and shows which segments contributed most to the change |
| F6 | When the catalog cannot answer a question, the assistant says so and suggests what it can answer |
| F7 | Sample questions have recorded answers, labeled with the model and the recording date |

Each question is independent: the assistant does not remember the previous one.

### Metrics and dimensions

| Metric | Definition |
|---|---|
| Gross revenue | Sum of approved payments, by payment date |
| Refunds | Sum of refunded amounts, by refund date |
| Net revenue | Gross revenue minus refunds; negative when refunds of older orders exceed new payments |
| Approval rate | Approved payment attempts divided by all payment attempts, by count, not amount |
| Average order value | Gross revenue divided by the number of orders with an approved payment |

Every metric can be filtered by period and by the three dimensions below. It can be grouped by one of them, or by day, week (starting on Monday) or month.

| Dimension | Values |
|---|---|
| Payment method | Credit card, Pix, boleto |
| Sales channel | Website, mobile app, marketplace |
| Product category | Depends on the store |

These rules make every result possible to calculate by hand ([ADR 0008](adr/0008-dataset-semantics.md)):

- An order belongs to one category and one channel. It can have several payment attempts, but at most one approved.
- Each attempt has one date. It is approved or declined on the same day; there are no pending payments.
- A refund has the payment method, channel and category of the order it returns.
- Amounts are whole cents in Brazilian reais. Rounding happens only for display: two decimals for money, one for percentages, half away from zero.
- Periods are calendar dates in the America/Sao_Paulo time zone.
- "Today" is a fixed date at the end of the dataset, shown on screen. It does not follow the clock.
- A division by zero has no result. It is shown as "no data", never as 0%.

### Comparing periods

- For gross revenue, refunds and net revenue, the contribution of a segment is its difference between the two periods. Segments are ordered by the size of that difference, ignoring the sign.
- Percentage change is the difference divided by the value of the first period. When that value is zero or negative, it is shown as "no data".
- For approval rate and average order value, each segment shows both values and its volume, without a contribution, because the segments do not add up to the total.
- Changes in approval rate are given in percentage points.
- Periods of different lengths can be compared, and the answer warns about it.

### Quality requirements

The numbers below are initial targets, to be revised once there is something to measure.

| ID | Area | Target |
|---|---|---|
| Q1 | Isolation | Once a question is bound to a store, nothing the model produces can read data from another store |
| Q2 | Correctness | At least 90% of the answerable evaluation questions pass |
| Q3 | Refusal | Every out-of-catalog question in the evaluation set is declined instead of guessed |
| Q4 | Latency | Each catalog query under 300 ms at the 95th percentile, over 200 runs after warm-up, on the full dataset of at least 100,000 orders; the report states the hardware |
| Q5 | Cost | No service that can charge for usage |
| Q6 | Availability | Sample questions keep working when the model provider is down or out of quota |
| Q7 | Accessibility | WCAG 2.2 level AA, with automated checks and a manual review of keyboard use, screen reader announcements and 200% zoom; every chart has an equivalent table |

### Situations the first version must handle

| Situation | Expected behavior |
|---|---|
| Period outside the dataset, or without data | The answer says so and gives the available range |
| Only part of the question is in the catalog | The available part is answered and the rest is declined |
| Empty question, or longer than 500 characters | Rejected before reaching the model |
| Store changed during an answer | The running answer is canceled |
| Too many questions, or quota exhausted | A clear message, with sample questions still available |
| Tool call limit reached | The data collected so far is shown without a conclusion |

## Out of scope

- Changing financial data
- Financial advice and forecasts
- Real customer data
- User accounts, uploads and connections to external systems
- Follow-up questions and saved history (candidates for a later version)

There is no login, so choosing a store is not access control: any visitor can open any fictional store. The project shows that the model cannot leave the chosen store. A real product would take the store from an authenticated user ([ADR 0009](adr/0009-store-session.md)).

## Risks

| Risk | Response |
|---|---|
| The free model tier shrinks or ends | Replaceable provider and recorded answers ([ADR 0005](adr/0005-model-provider.md)) |
| The model presents a correlation as a cause | Answers describe which segments changed and do not claim why |
| The model writes a number that no query returned | The model writes references and the application fills in the values ([ADR 0010](adr/0010-number-references.md)) |
| Someone types personal information | A notice next to the input explains that questions go to Google, which may use and review them, and stay in the local audit log for about 30 days |
| A recording goes stale | Recordings carry a fingerprint that CI compares with the current code ([ADR 0007](adr/0007-recordings.md)) |
| Scope grows | Anything outside the first version becomes an issue, not a change to the current milestone |
