# A server for the test of the playbook: Debian 13 with systemd, SSH and a user with sudo, as
# a new server usually comes. Docker is missing on purpose, because the playbook installs it.

# Pinned by digest, so that the same commit always uses the same base.
FROM debian:13-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979
RUN apt-get update \
  && apt-get install --yes --no-install-recommends \
    dbus iproute2 openssh-server python3 sudo systemd systemd-sysv \
  && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --shell /bin/bash admin \
  && echo 'admin ALL=(ALL) NOPASSWD: ALL' > /etc/sudoers.d/admin

# Tells systemd to skip what only makes sense on a real machine.
ENV container=docker
# Docker cannot keep its layers on top of the layers of another container.
VOLUME /var/lib/docker
# The signal that asks systemd to shut down.
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
