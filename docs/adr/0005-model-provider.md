# 0005: Free model tier behind a replaceable provider

**Status:** Accepted

## Context

The project needs a model that can call tools, at no cost. Free tiers have low limits, and those limits can change without notice.

## Decision

- Use a Flash model from the Gemini free tier. The exact model is pinned in configuration, never an alias such as `latest`, and is part of the evaluation fingerprint ([ADR 0006](0006-evaluation-gate.md)).
- Access models through a small interface owned by this project, with two adapters: Gemini and recorded responses.
- Each model turn can carry an opaque provider payload, which is stored and sent back unchanged. Gemini uses it for thought signatures, which must be returned between tool calls.
- Write the agent loop in the project instead of adopting an agent framework.
- Require a key from a project without billing. The quota errors of such a key name the free tier, which is how the key in use was confirmed.

## Alternatives

- **Paid API with a spending cap:** better limits and models, but breaks the zero-cost rule.
- **Local model:** no quota and no third party, but needs a capable machine and a large download from everyone who tries the project. It remains the fallback if the free tier ends.
- **Agent framework:** faster start, but hides the part this project wants to show: limits, validation, cancellation and error handling.

## Consequences

- Google may use and have people review content sent through the free tier. Data is fictional, and the interface asks users not to type personal or confidential information.
- When the quota ends, free questions pause and sample questions keep working.
- Changing the model is a configuration change plus a new live evaluation, since results are not comparable between models.

## References

- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Thought signatures](https://ai.google.dev/gemini-api/docs/thought-signatures)
