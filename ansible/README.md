# Installing on a server

An Ansible playbook that installs the whole system on a Debian 13 server, with the same `compose.yaml` as the local system. No server is running today: CI runs the playbook against a container ([ADR 0001](../docs/adr/0001-zero-cost-local-and-static-demo.md)).

## What it does

1. Checks the secrets, and stops before changing anything if one is missing, short or a local default.
2. Installs Docker and Docker Compose from the packages of Debian.
3. Sends the code of the current commit. Changes that are not committed are not sent.
4. Writes the secrets to `/opt/finance-copilot/.env`, which only root can read.
5. Builds the image, starts the system and waits until it is healthy.
6. Schedules the daily cleanup of the audit log.

Running it again changes nothing, or completes a run that stopped halfway.

## How to run

The server needs SSH, Python 3, `sudo` and access to the internet. Your machine needs Linux, macOS or WSL, with Git and Python 3.13 or newer.

```sh
python3 -m venv ~/.venvs/ansible
. ~/.venvs/ansible/bin/activate
cd ansible
pip install -r requirements.txt

cp inventory.example.ini inventory.ini      # the address of the server
cp secrets.example.yml secrets.yml          # the secrets: openssl rand -hex 32
chmod 600 secrets.yml
ansible-vault encrypt secrets.yml           # optional, asks for a password

ansible-playbook playbook.yml --extra-vars @secrets.yml
```

Add `--ask-vault-pass` if the file is encrypted, and `--ask-become-pass` if `sudo` asks for a password. Git ignores both copies.

To update, check out another commit and run the last command again.

## Opening the page

The system has no login, so its ports are open only on the server itself. Reach them through an SSH tunnel:

```sh
ssh -N -L 4131:127.0.0.1:4131 admin@server.example.com
```

While it runs, open <http://localhost:4131>. If the local system is using that port, stop it first.

On the server, `sudo docker compose logs` works from `/opt/finance-copilot/current`, and `journalctl --unit finance-copilot-purge-audit` shows the cleanups.

## Testing

`ansible/test/run.sh` starts a container with systemd and SSH, and checks that the playbook refuses wrong secrets, installs a healthy system, changes nothing the second time, and that everything comes back after a restart. It needs Docker and the tools above, opens no port and removes what it creates.

## Limits

- **No TLS and no domain.** The tunnel replaces them.
- **No backup.** The store data is fictional and can be loaded again, but the audit log would be lost.
- **Passwords of an existing database cannot be changed.** PostgreSQL reads them only when it is created. With a different one, the playbook fails and the system stops answering, until it runs again with the old one. The session secret and the model key can be changed at any time.
- **The network of the server must be trusted.** Debian 13 has Docker 26. Before version 28, a machine on the same network segment can skip the closed ports by adding a route to the internal address of a container. Without a trusted network, block forwarded connections to the Docker networks in a firewall.
- **Old versions are not deleted.** Each commit leaves a folder in `/opt/finance-copilot/releases` and an image in Docker.
- **Not tested on real hardware.** A container shares the kernel of the machine that runs the test.
