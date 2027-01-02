# 0001: Zero cost, local system and static demo

**Status:** Accepted

## Context

This is a personal project with no budget. It still has to show how a production system is built, tested and deployed, and a visitor should be able to see it working without installing anything.

A public demo of the full system would need a server and would expose a limited model quota to anyone.

## Decision

- Use only services that cannot charge for usage: no billing enabled, no card on file, no free trials.
- The full system runs locally with one Docker Compose command. Without a model key, it starts with recorded answers.
- The public demo is a static site on GitHub Pages. It plays answers recorded from real runs, makes no request to an API or a model, and says so on screen.
- An Ansible playbook installs the same containers on a server. CI runs it twice against a container: the first run must produce a healthy system, the second must change nothing. Ports stay open only on the server itself, reachable through an SSH tunnel, because the system has no login.
- CI uses standard GitHub-hosted runners, which are free for public repositories.

## Alternatives

- **A small rented server:** a live demo, but with a monthly cost, maintenance and a public endpoint that spends model quota.
- **Free application hosting:** limits and terms change often, and sleeping services make a poor first impression.
- **Managed cloud services:** closer to many companies' setups, but usage-based billing creates an open-ended risk.

## Consequences

- Visitors of the public demo choose from recorded questions. Free questions need the local setup.
- Isolation, limits and live answers are not visible in the demo. CI tests are the evidence for them.
- The playbook test does not prove DNS, TLS certificates or behavior on real hardware.
- Reaching a model limit causes an error, never a bill, so the application must handle those errors well.
