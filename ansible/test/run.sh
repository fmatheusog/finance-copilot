#!/bin/bash
# Tests the playbook against a container that behaves like a new server (ADR 0001).
#
# Needs Docker and the tools of requirements.txt. It opens no port on this machine, and removes
# everything it creates, also when it fails. Takes a few minutes, because the server starts
# empty and builds the image from zero.
set -euo pipefail
cd "$(dirname "$0")/.."

# The number of the process allows two tests at the same time.
name=finance-ansible-test-$$
work=$(mktemp --directory)

clean_up() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "The test failed. State of the server:"
    docker exec "$name" sh -c 'cd /opt/finance-copilot/current && docker compose ps --all && docker compose logs --tail 50' || true
  fi
  # The volume has the Docker data of the server.
  docker rm --force --volumes "$name" > /dev/null || true
  docker image rm "$name" > /dev/null || true
  rm -rf "$work"
  exit "$status"
}
trap clean_up EXIT

step() { echo; echo "== $*"; }
fail() { echo "FAILED: $*" >&2; exit 1; }
on_server() { docker exec "$name" "$@"; }

# --diff prints the content of the files, so it would show a secret that is not protected.
run_playbook() {
  ansible-playbook --inventory "$work/inventory.ini" --diff "$@" playbook.yml 2>&1 | tee "$work/last.log"
}

# The playbook must stop, name the secret that is wrong and leave the server as it was.
must_refuse() {
  local secret=$1
  shift
  if run_playbook "$@"; then fail "the playbook accepted a wrong $secret"; fi
  grep --quiet "$secret is missing, too short or not allowed" "$work/last.log" || fail "no message about $secret"
  grep --quiet --extended-regexp 'changed=0 .*failed=1' "$work/last.log" || fail "not a clean stop"
}

step "Start the server"
docker build --tag "$name" test
# systemd and Docker need the privileges. On a real server there is no container around them.
docker run --detach --name "$name" --hostname server --privileged --tmpfs /run --tmpfs /tmp "$name" > /dev/null
address=$(docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$name")
ssh-keygen -q -t ed25519 -N '' -f "$work/key"
on_server install --directory --owner admin --group admin --mode 700 /home/admin/.ssh
docker exec --interactive "$name" \
  install --owner admin --group admin --mode 600 /dev/stdin /home/admin/.ssh/authorized_keys < "$work/key.pub"
ssh_options=(-i "$work/key" -o IdentitiesOnly=yes -o UserKnownHostsFile="$work/known_hosts" -o StrictHostKeyChecking=accept-new)
cat > "$work/inventory.ini" << INVENTORY
[finance_copilot]
$address ansible_user=admin ansible_ssh_common_args='${ssh_options[*]}'
INVENTORY
timeout 60 sh -c 'until ssh "$@" true 2> /dev/null; do sleep 1; done' sh "${ssh_options[@]}" "admin@$address"

secrets=(superuser_password owner_password query_password audit_password session_secret)
for secret in "${secrets[@]}"; do
  echo "$secret: \"$(openssl rand -hex 32)\""
done > "$work/secrets.yml"

step "Without secrets, with a short one and with a default one: stops before changing anything"
must_refuse session_secret
for secret in "${secrets[@]}"; do
  grep --quiet "$secret is missing" "$work/last.log" || fail "no message about $secret"
done
must_refuse query_password --extra-vars "@$work/secrets.yml" --extra-vars query_password=short
must_refuse session_secret --extra-vars "@$work/secrets.yml" --extra-vars session_secret=local-session-secret-not-for-servers
if on_server sh -c 'command -v docker || ls /opt/finance-copilot' 2> /dev/null; then fail "the server was changed"; fi

step "First run: installs"
run_playbook --extra-vars "@$work/secrets.yml"
cp "$work/last.log" "$work/first.log"

# Check the services themselves as well as the change count printed by Ansible.
service_state() {
  on_server docker inspect --format '{{.Id}} {{.State.StartedAt}}' \
    finance-copilot-app-1 finance-copilot-db-1
}
first_state=$(service_state)

step "Second run: changes nothing"
run_playbook --extra-vars "@$work/secrets.yml"
grep --quiet --extended-regexp 'changed=0 .*failed=0' "$work/last.log" || fail "the second run changed something"
[ "$(service_state)" = "$first_state" ] || fail "the second run recreated or restarted a service"

step "No secret in the output"
cut --delimiter '"' --fields 2 "$work/secrets.yml" > "$work/values"
if grep --quiet --fixed-strings --file "$work/values" "$work/first.log" "$work/last.log"; then fail "a secret was printed"; fi

step "Only root reads the environment file"
[ "$(on_server stat --format '%a %U' /opt/finance-copilot/.env)" = "600 root" ] || fail "wrong mode or owner"

step "The ports are open only on the server itself"
ports=$(on_server ss --listening --tcp --numeric --no-header '( sport = 4131 or sport = 4132 )' | awk '{ print $4 }' | sort | xargs)
[ "$ports" = "127.0.0.1:4131 127.0.0.1:4132" ] || fail "listening on: $ports"

# A socket file instead of a port, because a port of this machine may be in use.
step "The page opens through an SSH tunnel"
ssh "${ssh_options[@]}" -f -N -o ExitOnForwardFailure=yes -L "$work/tunnel:127.0.0.1:4131" "admin@$address"
curl --fail --silent --show-error --unix-socket "$work/tunnel" http://localhost:4131/ | grep "<title>Finance Copilot</title>"

step "The cleanup of the audit log works"
on_server systemctl start finance-copilot-purge-audit.service
on_server journalctl --unit finance-copilot-purge-audit.service --output cat | grep "Deleted 0 audit entries"

step "After a restart of the server, everything comes back"
docker restart "$name" > /dev/null
# shellcheck disable=SC2016 # The expression runs on the server.
timeout 120 docker exec "$name" sh -c '
  until [ "$(docker ps --quiet --filter name=finance-copilot --filter health=healthy 2> /dev/null | wc -l)" = 2 ]; do sleep 1; done
' || fail "the system did not come back"
on_server systemctl is-active finance-copilot-purge-audit.timer

step "All checks passed"
