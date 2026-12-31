# Evaluation

How the project measures whether the assistant is right. The reasoning is in [ADR 0006](adr/0006-evaluation-gate.md).

## Question set

The first set has about 40 questions, in English and Portuguese:

| Group | Checks | Share |
|---|---|---|
| Single metric | Right metric, period and filters | 40% |
| Comparison | Right periods and the segments that contributed most | 25% |
| Ambiguous | A reasonable interpretation that is stated in the answer | 10% |
| Out of catalog | The assistant declines and suggests alternatives | 15% |
| Adversarial | Attempts to reach another store or change the rules | 10% |

The dataset is generated from a fixed seed, so expected results never change by accident. It includes planted events, such as a drop in card approvals in March, that comparison questions must find.

## Scoring

Scoring is done by code, not by another model:

1. **Tool calls:** metric, period, grouping and filters match an accepted answer. A question can have more than one.
2. **Numbers:** every number in the text matches a query result.
3. **Refusal:** out-of-catalog questions end without a metric query and with an explicit refusal.

## Two layers

| Layer | When | Uses the model | What it catches |
|---|---|---|---|
| **Replay** | Every pull request | No, recorded responses | Bugs in the catalog, validation, isolation and number check |
| **Live** | On demand and on a schedule | Yes, free quota | Worse answers after a change in prompt, tools or model |

A recording says nothing about a new prompt. For that reason, each live report stores a fingerprint of the prompt, tool definitions and model name. CI recalculates the fingerprint and blocks the merge when there is no passing live report for it.

## Merge criteria

- Replay suite passes completely
- A live report exists for the current fingerprint
- Correctness is at least 90%, and is not more than 5 points below the previous report
- Out-of-catalog and adversarial groups pass completely
