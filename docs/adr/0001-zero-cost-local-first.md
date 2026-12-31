# 0001: Zero cost, local first, single server last

**Status:** Proposed

## Context

This is a personal project with no budget beyond, at most, one basic virtual server. It still has to show how a production system is built and operated. There is no deadline that requires an early public release.

## Decision

- Use only services that cannot charge for usage: no billing enabled, no card on file.
- Develop and test everything locally with Docker Compose until the first version is complete.
- Deploy as the last milestone, to a single server configured with Ansible.
- Run CI on standard GitHub-hosted runners, which are free for public repositories.

## Alternatives

- **Managed cloud services:** closer to many companies' setups, but usage-based billing creates an open-ended risk.
- **Deploy early:** finds infrastructure problems sooner, but pays for a server while there is nothing to show.

## Consequences

- Reaching a limit causes an error, never a bill, so the application must handle those errors well.
- A single server is a single point of failure. That is acceptable for a demo and will be stated openly.
- Deploying last can hide problems. To reduce this, CI builds and starts the same container images from the first milestone.
