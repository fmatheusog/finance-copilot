# 0002: TypeScript monorepo with Fastify

**Status:** Proposed

## Context

The web app and the API exchange structured events: agent steps, query results and answers. The same tool definitions are needed to validate requests, to describe tools to the model and to render results.

## Decision

- Use TypeScript on both sides, in one repository managed with pnpm workspaces.
- Build the API with Fastify, and stream events to the browser with server-sent events.
- Define contracts once as JSON Schema, using TypeBox to derive the TypeScript types.

## Alternatives

- **NestJS:** brings a complete structure and dependency injection. That helps large teams, but adds concepts this small API does not need.
- **ASP.NET Core:** the author's main professional back-end stack. It would require generating or duplicating types across languages, and it is planned for other projects in this portfolio.
- **Next.js for everything:** fewer parts, but mixes the interface with a long-running agent and blurs the boundary this project wants to show.
- **WebSockets:** allow messages in both directions, which is not needed here. Server-sent events run over plain HTTP.

## Consequences

- Fastify validates with JSON Schema and the Gemini SDK accepts JSON Schema for tool parameters, so one definition can serve both.
- Fastify does not impose an architecture. The boundaries between packages have to be defined and checked by the project itself.
