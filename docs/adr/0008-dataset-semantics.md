# 0008: Simple and explicit dataset rules

**Status:** Accepted

## Context

A test needs an expected value that a person can calculate. "Revenue last month by category" has several valid results until the rules are fixed: which date counts, in which time zone, what "last month" means for data that never changes, and how to split an order with items from two categories.

## Decision

- The dataset is generated from a fixed seed and ends on a fixed date. The prompt, the tools, the tests and the demo treat that date as today.
- Money is stored as integer cents. Ratios are calculated without rounding and rounded only for display.
- Dates use the America/Sao_Paulo time zone. Periods include the first day and exclude the day after the last.
- Each order has exactly one product category.
- A payment attempt is approved or declined on the day it was made.
- A refund has the payment method of the approved payment it returns.
- The dataset contains planted events, such as a drop in card approvals in March, described in one file that the evaluation also reads.

## Alternatives

- **Dataset that follows the clock:** looks fresher, but expected results and recordings would change every day.
- **Orders with several items:** more realistic. Revenue by category would then need a rule to split payments, refunds and leftover cents. That adds SQL and tests without helping to show isolation or evaluation, the two subjects of this project.
- **Decimal amounts:** PostgreSQL handles them exactly, but JavaScript numbers do not. Integer cents are safe in both.

## Consequences

- For revenue and refunds, the segments of any dimension add up to the total. A test checks it.
- A small table of payments, short enough to calculate by hand, proves each metric. The large dataset is used for performance and for the demo.
- The data is simpler than that of a real store, and the README says so.
