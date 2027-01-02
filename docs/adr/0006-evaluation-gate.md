# 0006: Two-layer evaluation gate

**Status:** Proposed

## Context

A small change to a prompt can improve one answer and break five others. Quality has to be checked before merging, but calling the model on every pull request would use up the free quota and make CI fail for reasons unrelated to the change.

## Decision

Split the evaluation in two:

- **Replay**, on every pull request, uses recorded model responses and tests everything around the model.
- **Live**, run by the maintainer, calls the model and produces a report that is committed to the repository.

Each live report carries a fingerprint of everything that affects the answers: prompt, tool definitions and result format, catalog, limits of the agent loop, model and its parameters, dataset version and question set. CI blocks a merge when the reports for the current fingerprint do not meet the [merge criteria](../evaluation.md#merge-criteria).

Scoring is done by code. The catalog makes this possible, because the expected tool call is known.

One run per question decides the merge. Each release also has a stability report with three runs per question, and published quality numbers come from it.

CI never receives the model key. Pull requests, including those from forks, run without secrets, and `pull_request_target` is not used.

## Alternatives

- **Live evaluation on every pull request:** simpler to explain, but slow, unstable and limited by quota. It would also put the key within reach of code under review.
- **Replay only:** fast and free, but would never notice a worse prompt.
- **Three runs for every change:** less noise, but about 360 model calls for each prompt change, which can take days on a free tier.
- **Blocking on any drop from the previous report:** with 40 questions, a drop of 5 points is two questions, which can be chance. The report shows the drop, and the fixed threshold decides.
- **Another model as the judge:** useful for style, but adds cost and a second source of error to something code can check.

## Consequences

- Changing the prompt has a visible cost: a new live run before merging. This is intentional.
- Someone could commit a false report. With one maintainer, the protection is that anyone with a key can repeat the run.
- A contributor without a key cannot complete a prompt change alone. The maintainer reviews the code first and then runs the evaluation.
- Answers vary between runs, so a single run can pass or fail by chance near the threshold. The rules for repeating a run are in the [evaluation document](../evaluation.md).
