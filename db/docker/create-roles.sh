#!/bin/sh
# Creates the login roles and the databases (ADR 0003 and ADR 0011).
#
# The PostgreSQL image runs this file once, as superuser, when the data folder is
# empty. It is the only moment when a superuser is used: everything else connects
# with one of the roles below. Docker Compose, CI and the Ansible playbook all
# use this same file.
#
# Expects OWNER_PASSWORD, QUERY_PASSWORD, AUDIT_PASSWORD and APP_DATABASES, a list
# of database names separated by spaces.
set -eu

# Passwords are passed as psql variables and quoted by psql (:'name'), so special
# characters in them cannot change the commands.
psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  --set owner_password="$OWNER_PASSWORD" \
  --set query_password="$QUERY_PASSWORD" \
  --set audit_password="$AUDIT_PASSWORD" <<'SQL'
-- Owns the schemas, runs migrations, loads the dataset and deletes old audit entries.
CREATE ROLE copilot_owner LOGIN PASSWORD :'owner_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;

-- Used by the API to read store data. The two settings are a second barrier: even
-- with a wrong grant this role starts read-only, and no query runs for long.
CREATE ROLE copilot_query LOGIN PASSWORD :'query_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
ALTER ROLE copilot_query SET default_transaction_read_only = on;
ALTER ROLE copilot_query SET statement_timeout = '3s';

-- Used by the API to add entries to the audit log, and nothing else.
CREATE ROLE copilot_audit LOGIN PASSWORD :'audit_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
ALTER ROLE copilot_audit SET statement_timeout = '3s';
SQL

for database in $APP_DATABASES; do
  psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
    --set database="$database" <<'SQL'
CREATE DATABASE :"database" OWNER copilot_owner;

-- By default every role can connect to every database. Only ours may.
REVOKE ALL ON DATABASE :"database" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"database" TO copilot_query, copilot_audit;
SQL
done
