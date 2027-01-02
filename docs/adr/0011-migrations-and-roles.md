# 0011: Kysely migrations with SQL for roles and policies

**Status:** Accepted

## Context

The database has roles, policies and grants besides tables. They are the core of the isolation and must be reviewed, versioned and identical in every environment.

## Decision

- Use the migrator included in Kysely, with policies and grants written in plain SQL inside the migrations. Migrations only go forward.
- Create the login roles in one script that runs before the migrations, used by Docker Compose, by the tests and by the Ansible playbook. Passwords come from the environment.
- Docker Compose has default passwords and a default cookie key, clearly named as local, so that the system starts with one command. The Ansible playbook has no defaults and stops if a secret is missing.

## Alternatives

- **A separate migration tool:** more features, but one more dependency for a small schema.
- **An ORM that generates the schema:** row-level security support is partial, and it is the part that most needs to be visible.

## Consequences

- Undoing a change means writing a new migration.
- The migrations read as the history of the security model.
