# Architecture decision records

Each record explains one decision: the context, the choice, the alternatives and what the choice costs.

A record starts as **Proposed** and becomes **Accepted** once reviewed. Accepted records are not rewritten; a new record replaces the old one.

| Number | Decision | Status |
|---|---|---|
| [0001](0001-zero-cost-local-and-static-demo.md) | Zero cost, local system and static demo | Accepted |
| [0002](0002-typescript-monorepo-fastify.md) | TypeScript monorepo with Fastify | Accepted |
| [0003](0003-postgresql-row-level-security.md) | PostgreSQL with row-level security | Accepted |
| [0004](0004-metric-catalog.md) | Metric catalog instead of generated SQL | Accepted |
| [0005](0005-model-provider.md) | Free model tier behind a replaceable provider | Accepted |
| [0006](0006-evaluation-gate.md) | Two-layer evaluation gate | Accepted |
| [0007](0007-recordings.md) | One recording format for replay and for the demo | Accepted |
| [0008](0008-dataset-semantics.md) | Simple and explicit dataset rules | Accepted |
| [0009](0009-store-session.md) | The store lives in a signed session cookie | Accepted |
| [0010](0010-number-references.md) | The model refers to numbers instead of writing them | Accepted |
| [0011](0011-migrations-and-roles.md) | Kysely migrations with SQL for roles and policies | Accepted |
