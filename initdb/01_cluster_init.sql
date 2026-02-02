-- 1. Enable Citus extension
CREATE EXTENSION IF NOT EXISTS citus;

-- 2. Performance (Async Writes)
ALTER SYSTEM SET synchronous_commit = 'off';

-- 3. Create Replication User
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_user WHERE usename = 'rep_user') THEN
        CREATE USER rep_user REPLICATION LOGIN CONNECTION LIMIT 100 ENCRYPTED PASSWORD 'rep_password';
    END IF;
END $$;

-- 4. FIX: Allow replication connections in pg_hba.conf
-- This appends the trust rule for replication to the config file
-- and reloads the configuration so it takes effect immediately.
DO $$
BEGIN
    -- This command is specific to the Docker environment to allow the replica containers in
    EXECUTE format('COPY (SELECT NULL) TO PROGRAM %L', 'echo "host replication rep_user 0.0.0.0/0 trust" >> /var/lib/postgresql/data/pg_hba.conf');
    PERFORM pg_reload_conf();
END $$;