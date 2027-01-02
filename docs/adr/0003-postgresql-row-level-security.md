# 0003: PostgreSQL with row-level security

**Status:** Accepted

## Context

Several stores share one database, and part of each request is decided by a language model that can be manipulated. A forgotten `WHERE` clause must not expose another store's data.

## Decision

Use PostgreSQL and enforce isolation in the database itself:

- Every table with store data has a store identifier, row-level security enabled and forced, and a policy for reading and writing. Keys between these tables include the store identifier.
- The API selects the store at the start of each transaction with `set_config('app.store_id', <id>, true)`, which lasts only until the transaction ends.
- The policy treats a missing **or empty** setting as "no store", and returns no rows: `store_id = NULLIF(current_setting('app.store_id', true), '')`.
- The `stores` table, with names only, is the one exception: it has to be read before a store is selected.
- The audit log and the migration history are not store data. They are protected by grants, and the query role cannot open them.
- Three roles, none of them a superuser or able to bypass row-level security:

| Role | Can |
|---|---|
| Owner | Own the schema, run migrations, load the dataset and delete old audit entries |
| Query | Read store data, always through the policies |
| Audit | Add entries to the audit log, without reading them |

- Queries are written with Kysely, a typed query builder. Values are always parameters; names of columns come from the catalog, never from input.

## Alternatives

- **Filtering only in application code:** simpler, but a single mistake exposes data.
- **One database or schema per store:** stronger separation, but migrations and connections multiply with each store.
- **SQL Server:** also supports row-level security, but its container needs at least 2 GB of memory, a lot to ask of anyone who wants to try the project locally.
- **A full ORM:** convenient for writing entities. This project mostly runs aggregations, where staying close to SQL is clearer.

## Consequences

- Every query must run inside a transaction that sets the store. A single helper does this, and other access to the connection is not exported.
- This protects against forgotten filters and against anything the model does. It does not protect against code that can run any SQL, because such code could select another store. Parameters and the single helper cover that part.
- The empty case matters: a transaction-local custom setting has been [reported](https://www.postgresql.org/message-id/CA+Q86ij0KDCB0G45G509-8q0DNR611gcKG-sSM83GA1EBL7boA@mail.gmail.com) to become an empty string, not null, on a reused connection.
- Forced security also applies to the owner, so the dataset is loaded one store at a time.
- Tests must connect with the real query role. Superusers always bypass row-level security, so tests running as one would pass without proving anything.
- Views and functions can run with the rights of their owner. The first version has neither on store tables, and a test reads the PostgreSQL catalog to confirm this and to find any table without a policy that is not in the short list of exceptions above.

## References

- [Row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [Configuration settings functions](https://www.postgresql.org/docs/current/functions-admin.html)
