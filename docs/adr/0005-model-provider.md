# 0005: Free model tier behind a replaceable provider

**Status:** Proposed

## Context

The project needs a model that can call tools, at no cost. Free tiers have low limits, those limits can change without notice, and a small server cannot run a capable model by itself.

## Decision

- Use a Flash model from the Gemini free tier as the default provider.
- Access models through a small interface owned by this project, with adapters for Gemini and for recorded responses. An adapter for a local model is optional, for development.
- Write the agent loop in the project instead of adopting an agent framework.
- Serve sample questions from recorded answers. Free questions use the live model, within limits per visitor and per day.

## Alternatives

- **Paid API with a spending cap:** better limits and models, but breaks the zero-cost rule.
- **Visitors bring their own API key:** no cost, but few visitors have one, and handling other people's secrets adds risk.
- **Agent framework:** faster start, but hides the part this project wants to show: limits, validation, cancellation and error handling.

## Consequences

- Content sent through the Gemini free tier may be used by Google to improve its products. Data is fictional, and the interface warns visitors before they type.
- The public demo keeps working, with sample questions, when the quota ends.
- Changing the model is a configuration change plus a new live evaluation, since results are not comparable between models.

## References

- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
