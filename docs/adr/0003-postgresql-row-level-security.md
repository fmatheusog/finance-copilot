# 0003: PostgreSQL with row-level security

**Status:** Proposed

## Context

Several stores share one database, and part of each request is decided by a language model that can be manipulated. A forgotten `WHERE` clause must not expose another store's data.

## Decision

Use PostgreSQL and enforce isolation in the database itself:

- Every table with store data has a store identifier, row-level security enabled and forced, and a policy.
- The API selects the store at the start of each transaction with `set_config('app.store_id', <id>, true)`, which lasts only until the transaction ends.
- The policy treats a missing **or empty** setting as "no store", and returns no rows.
- Three roles: one owns the schema and runs migrations, one only reads store data, one only appends to the audit log. None used by the API is a superuser or can bypass row-level security.
- Queries are written with Kysely, a typed query builder.

## Alternatives

- **Filtering only in application code:** simpler, but a single mistake exposes data.
- **One database or schema per store:** stronger separation, but migrations and connections multiply with each store.
- **SQL Server:** also supports row-level security, but its container needs at least 2 GB of memory, a lot to ask of anyone who wants to try the project locally.
- **A full ORM:** convenient for writing entities. This project mostly runs aggregations, where staying close to SQL is clearer.

## Consequences

- Every query must run inside a transaction that sets the store. A single helper does this, and other access to the connection is not exported.
- The empty case matters: a transaction-local custom setting has been [reported](https://www.postgresql.org/message-id/CA+Q86ij0KDCB0G45G509-8q0DNR611gcKG-sSM83GA1EBL7boA@mail.gmail.com) to become an empty string, not null, on a reused connection.
- Tests must connect with the real API role. Superusers always bypass row-level security, so tests running as one would pass without proving anything.

## References

- [Row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [Configuration settings functions](https://www.postgresql.org/docs/current/functions-admin.html)
