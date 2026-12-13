\set ON_ERROR_STOP on

-- Run using the project operator on the project postgres database.
SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', name)
FROM (VALUES ('prostaffino_migrator'), ('prostaffino_health'), ('prostaffino_intake'), ('prostaffino_auth'),
  ('prostaffino_admin'), ('prostaffino_worker'), ('prostaffino_purge'), ('prostaffino_audit_read')) AS expected(name)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = expected.name)
\gexec

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('prostaffino_migrator', 'prostaffino_health', 'prostaffino_intake',
    'prostaffino_auth', 'prostaffino_admin', 'prostaffino_worker', 'prostaffino_purge', 'prostaffino_audit_read')
    AND (NOT rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
    RAISE EXCEPTION 'ProStaffino database role has unexpected privileges';
  END IF;
END $$;

GRANT prostaffino_migrator TO CURRENT_USER;
SELECT 'CREATE DATABASE prostaffino OWNER prostaffino_migrator'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'prostaffino')
\gexec

DO $$
BEGIN
  IF (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = 'prostaffino') <> 'prostaffino_migrator' THEN
    RAISE EXCEPTION 'Existing database has an unexpected owner';
  END IF;
END $$;
