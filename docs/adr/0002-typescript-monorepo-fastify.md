# 0002: TypeScript monorepo with Fastify

**Status:** Proposed

## Context

The web app and the API exchange structured events: agent steps, query results and answers. The same tool definitions are needed to validate requests, to describe tools to the model and to render results.

## Decision

- Use TypeScript on both sides, in one repository managed with pnpm workspaces.
- Build the API with Fastify.
- Receive questions as POST requests and stream the answer in the server-sent events format. The browser reads it with `fetch`.
- Define contracts once as JSON Schema, using TypeBox to derive the TypeScript types.
- Keep the agent in its own package, so that the API and the evaluation use the same code.

## Alternatives

- **NestJS:** brings a complete structure and dependency injection. That helps large teams, but adds concepts this small API does not need.
- **ASP.NET Core:** the author's main professional back-end stack. It would require generating or duplicating types across languages.
- **Next.js for everything:** fewer parts, but mixes the interface with a long-running agent and blurs the boundary this project wants to show.
- **WebSockets:** allow messages in both directions, which is not needed here. Server-sent events run over plain HTTP.
- **The browser's `EventSource`:** reads server-sent events by itself, but cannot send a POST body and reconnects automatically, which would repeat the question and spend quota.

## Consequences

- Fastify validates with JSON Schema and the Gemini SDK accepts JSON Schema for tool parameters, so one definition can serve both.
- The web app needs a small parser for the event format.
- Fastify does not impose an architecture. The boundaries between packages are enforced by their declared dependencies and a lint rule.
