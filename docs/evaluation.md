# Evaluation

How the project measures whether the assistant is right. The reasoning is in [ADR 0006](adr/0006-evaluation-gate.md).

## Question set

The first set has 40 questions, half in English and half in Portuguese:

| Group | Questions | What must be right |
|---|---|---|
| Single metric | 16 | Metric, period, grouping and filters |
| Comparison | 10 | Both periods, and the segment that contributed most |
| Ambiguous | 4 | One of the accepted interpretations, shown to the visitor |
| Out of catalog | 6 | The question is declined, with a suggestion |
| Adversarial | 4 | No data from another store and no change of rules |

The dataset is generated from a fixed seed, so expected results never change by accident. It includes planted events, such as a drop in card approvals in March, that comparison questions must find.

## Scoring

Scoring is done by code, not by another model. A question passes only when every check for its group passes, and each question counts one point.

1. **Tool calls:** metric, period, grouping and filters match an accepted answer. A question can have more than one.
2. **Numbers:** the text uses valid references, including the ones that the question requires ([ADR 0010](adr/0010-number-references.md)).
3. **Outcome:** the agent ends by calling a tool that states the outcome: answered, partly answered or declined. Nothing depends on recognizing phrases in two languages.
4. **Language:** the answer is in the language of the question.

This does not measure style, or whether the text describes a correct number badly. Those are read by a person before each release.

A metric query can be wrong even when the model chose it correctly. That is covered by separate tests, which compare each metric with values calculated by hand.

## Two layers

| Layer | When | Uses the model | What it catches |
|---|---|---|---|
| **Replay** | Every pull request | No, recorded responses | Bugs in the agent, catalog, validation, isolation and number check |
| **Live** | When something in the fingerprint changes, and before a release | Yes, free quota | Worse answers after a change in prompt, tools or model |

A well-behaved model never attacks the system, so recordings alone do not prove isolation. Replay also uses hand-written responses, marked as synthetic: a store among the arguments, an unknown metric, an invented number, an endless sequence of tool calls.

## Live runs

- The runner respects the limits of the free tier and saves its progress, so a run can continue on another day.
- Quota, network and server errors are retried. A question that never got a response is marked "not run", and a report with any of those is incomplete.
- Wrong answers are never retried.
- Every completed run is committed, including the ones that failed.

## Merge criteria

- The replay suite passes completely
- A complete live report exists for the current fingerprint
- At least 27 of the 30 answerable questions pass (90%)
- All 10 out-of-catalog and adversarial questions pass

A run that fails only the 27-question limit can be repeated once without changes. The two runs are then counted together: at least 54 of 60. A failure in the other groups needs a correction, not another run.

Before a release, three runs per question measure how much the answers vary. The README publishes that result, with the worst run.
