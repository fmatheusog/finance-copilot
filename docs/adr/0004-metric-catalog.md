# 0004: Metric catalog instead of generated SQL

**Status:** Proposed

## Context

The assistant must turn a question into a database query. The common approach is to let the model write SQL. That answers more questions, but a query can run without errors and still be wrong, for example by counting refunded orders as revenue.

## Decision

The model does not write SQL. It chooses from a catalog of metrics, dimensions, periods and filters, and the application builds the parameterized query.

Each catalog entry contains the definition in plain language, the allowed dimensions and the query. The interface shows that definition along with the executed query.

## Alternatives

- **Free SQL with a read-only role:** more flexible, but harder to verify, to evaluate and to protect from expensive queries.
- **Free SQL checked by a parser:** blocks dangerous statements, but cannot tell whether "revenue" was calculated correctly.
- **An existing semantic layer product:** solves a larger problem and adds another service to run.

## Consequences

- A metric has one definition, so the same question always uses the same calculation.
- Evaluation becomes simple: compare the chosen metric, period and filters with the expected ones.
- Questions outside the catalog are declined, even when the data exists. Declined questions stay in the audit log and help decide which metrics to add.
