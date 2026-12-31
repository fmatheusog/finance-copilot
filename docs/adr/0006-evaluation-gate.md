# 0006: Two-layer evaluation gate

**Status:** Proposed

## Context

A small change to a prompt can improve one answer and break five others. Quality has to be checked before merging, but calling the model on every pull request would use up the free quota and make CI fail for reasons unrelated to the change.

## Decision

Split the evaluation in two:

- **Replay**, on every pull request, uses recorded model responses and tests everything around the model.
- **Live**, on demand and on a schedule, calls the model and produces a report that is committed to the repository.

Each live report carries a fingerprint of the prompt, tool definitions and model name. CI blocks a merge when the current fingerprint has no passing report.

Scoring is done by code. The catalog makes this possible, because the expected tool call is known.

## Alternatives

- **Live evaluation on every pull request:** simpler to explain, but slow, unstable and limited by quota.
- **Replay only:** fast and free, but would never notice a worse prompt.
- **Another model as the judge:** useful for style, but adds cost and a second source of error to something code can check.

## Consequences

- Changing the prompt has a visible cost: a new live run before merging. This is intentional.
- Someone could commit a false report. For a project with one maintainer, the scheduled run is enough to reveal it.
- Model answers vary between runs, so the threshold is not 100% and small drops are tolerated.
