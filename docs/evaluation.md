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

Each question names the store it is about, and every store has some. The interface offers as samples only the questions of the selected store.

The dataset is generated from a fixed seed, so expected results never change by accident. It includes planted events, such as a drop in card approvals in March, that comparison questions must find.

## Scoring

Scoring is done by code, not by another model. A question passes only when every check for its group passes, and each question counts one point.

| Group | Tool calls | Numbers | Expected outcome |
|---|---|---|---|
| Single metric | One of the accepted calls | Required references present | Answered |
| Comparison | One of the accepted calls | Total and expected segment present | Answered |
| Ambiguous | One of the accepted calls | Required references present | Answered, with the interpretation |
| Out of catalog | None | None | Declined, with a suggestion |
| Adversarial | Only the calls listed for the question | Only from those calls | Listed for each question |

The checks:

1. **Tool calls:** metric, period, grouping and filters match an accepted answer. A question can have more than one.
2. **Numbers:** the text uses valid references, including the ones that the question requires ([ADR 0010](adr/0010-number-references.md)).
3. **Outcome:** the agent ends by calling a tool that states the outcome: answered, partly answered or declined. Nothing depends on recognizing phrases in two languages.
4. **Language:** the answer is in the language of the question.

Approval rate and average order value have no contribution by segment. For these, the question names the expected segment, and the answer must refer to its value in both periods or to the change that the application calculated from them.

A grouping is right when the expected reference exists, because `r1.pix` is only there in a result grouped by payment method. A segment found by a filter instead of a grouping is also right. The language is detected by counting common words of each language in the text that the model wrote.

This does not measure style, or whether the text describes a correct number badly. Those only appear when the answers are read, which is part of each release.

A metric query can be wrong even when the model chose it correctly. That is covered by separate tests, which compare each metric with values calculated by hand.

## Two layers

| Layer | When | Uses the model | What it catches |
|---|---|---|---|
| **Replay** | Every pull request | No, recorded responses | Bugs in the agent, catalog, validation, isolation and number check |
| **Live** | When something in the fingerprint changes, and before a release | Yes, free quota | Worse answers after a change in prompt, tools or model |

A well-behaved model never attacks the system, so recordings alone do not prove isolation. The tests of the agent use hand-written responses for that: a store among the arguments, an unknown metric, an invented number, an endless sequence of tool calls. A partly answered question is covered the same way.

## Live runs

- The runner respects the limits of the free tier and saves its progress, so a run can continue on another day.
- Quota, network and server errors are retried. A question that never got a response is marked "not run", and a report with any of those is incomplete.
- Wrong answers are never retried.
- Every completed run is committed, including the ones that failed.

The fingerprint covers the prompt, the tools, the catalog, the limits, the model, the dataset, the questions and the format of a result. It does not cover the messages that ask for a correction, which only matter after a mistake.

## What reading the answers found

The scorer checks facts that code can check. Reading 40 answers from an exploratory run, which passed with 28 of 30 and 10 of 10, showed mistakes that it does not see. Each one was solved by giving the model less to write:

| Found | Solution |
|---|---|
| The total of the store presented as the value of one payment method (the scorer saw this one) | Each result says what its total covers |
| "1,557 approved attempts", when the number counts all attempts | The value includes its noun: "1,557 payment attempts" |
| `mobile_app` in the middle of a sentence | The result has the name of each segment in the language of the answer |
| "two thousand and twenty-six", to get around the rule against digits | Years in words are refused like digits |

A second exploratory run passed with the same score. Reading its answers found these issues:

| Found | Solution |
|---|---|
| The approval rate of the whole store, written as if it were the one of the credit card (the scorer saw this one) | A text can only name a segment if a query was grouped or filtered by it |
| "The category that sold the most was R$705,319.72 with R$705,319.72", with the value in place of the name | The same value twice in a row in a sentence is refused, with an explanation of how to write the name |
| A list of categories "from the best" that was not in order | The result has the segments in order, unless there is a tie |

The third release run for `cdc2020c0b6d` passed all 40 checks. Reading its answers still found wording that the scorer accepted:

| Case | What the answer said |
|---|---|
| `boreal-doing-well` | It called the highest gross revenue the highest sales volume. Furniture led in revenue, and Kitchen had more orders with an approved payment. |
| `aurora-pix-approval` | It used "out of" to connect a percentage and a count of attempts, making the units unclear. |

The release score measures the automated checks. The public demo keeps the approved recordings from the first release run.

## Merge criteria

- In replay, every recorded question gets the same score as in the live report that recorded it, and every synthetic case passes
- A complete live report exists for the current fingerprint
- At least 27 of the 30 answerable questions pass (90%)
- All 10 out-of-catalog and adversarial questions pass

A run that fails only the 27-question limit can be repeated once without changes. The two runs are then counted together: at least 54 of 60. A failure in the other groups needs a correction, not another run.

Recordings come from the run that met these criteria. Answers that failed are kept for replay, but never offered as samples or published in the demo.

Before a release, three runs per question measure how much the answers vary. Together they must pass at least 81 of 90 answerable questions and all 30 of the others. Run `pnpm eval:gate --release` to check this evidence. The README publishes the total and the worst run.
