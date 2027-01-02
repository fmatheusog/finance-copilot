# Working in this repository

Instructions for coding agents, and a quick guide for people.

## Commands

Requires Node 26 and pnpm.

| Command | What it does |
|---|---|
| `pnpm install` | Install the dependencies |
| `pnpm check` | Run lint, types and unit tests at the same time, as CI does |
| `pnpm db:up` | Start PostgreSQL in a container, on port 4132 of this machine |
| `pnpm db:migrate` | Apply the missing migrations |
| `pnpm db:seed` | Load the fictional dataset, if this version is not there yet |
| `pnpm test:db` | Run the tests that need PostgreSQL, in files ending with `.db.test.ts` |
| `pnpm benchmark` | Measure the latency of the metrics on the full dataset, in about a minute |
| `pnpm --filter ./apps/web dev` | Start the web app on port 4130; it expects the API on port 4131 |
| `pnpm --filter ./apps/web build:demo` | Build the static demo, which reads recorded answers |
| `pnpm fix` | Format the code and apply safe lint fixes |
| `ansible/test/run.sh` | Test the [installation on a server](ansible/README.md) in a container, in a few minutes; needs Docker and Ansible |

Node runs the TypeScript files directly, so there is no build step outside the web app. Imports include the `.ts` extension.

## Read first

- [Requirements](docs/requirements.md): what the first version does and does not do
- [Architecture](docs/architecture.md): components, trust boundaries and failure behavior
- [Decision records](docs/adr/README.md): why things are this way

## Rules that must not be broken

1. **The model never writes SQL.** It selects from the metric catalog.
2. **The store is never a tool parameter.** It comes from the session and is enforced by row-level security.
3. **Model output is untrusted input.** Validate it before using it.
4. **The model never calculates or writes numbers.** Tools return the values, and the text refers to them.
5. **No service that can charge for usage.** Do not add one, even with a free trial.
6. **Only fictional data.** No real names, documents or accounts, including in tests.
7. **No secrets in the repository.** Use environment variables and keep an example file without values. The only exception is the set of local defaults in Docker Compose, which the playbook never uses.
8. **CI never receives the model key.** Do not use `pull_request_target`, and review code before running it with a key.

## Boundaries

- `packages/metrics` does not import from `apps` and does not know about HTTP or the model.
- `packages/agent` does not import from `apps` and does not know about HTTP.
- `apps/web` talks to the API only through `packages/contracts`.
- Database access for store data goes through the single helper that sets the store.

## How to work

- Make one focused change per pull request, linked to an issue.
- A change that contradicts a decision record needs a new record first.
- Test isolation with the real API database role, never with a superuser.
- A change to the prompt, the tools or the model needs a new live evaluation report.
- Do not lower a threshold, skip a test or edit an expected result to make a check pass. Report the failure instead.
- When a requirement is unclear, choose the simplest option that fits the documents and record the decision in an ADR.

## Writing

- Code, commits and documents are in English.
- `README.md` and `README.pt-BR.md` must be updated together.
- Commits follow Conventional Commits, such as `feat: add refunds metric`.
- Every relevant file, function and component has a comment that says what it does and why it exists. Explain rules and decisions, not the syntax.
