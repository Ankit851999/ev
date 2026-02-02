-- Current State (Hot)
CREATE TABLE IF NOT EXISTS vehicle_current_status (vehicle_id TEXT PRIMARY KEY, soc NUMERIC, kwh_delivered_dc NUMERIC, battery_temp NUMERIC, ts TIMESTAMPTZ);
CREATE TABLE IF NOT EXISTS meter_current_status (meter_id TEXT PRIMARY KEY, kwh_consumed_ac NUMERIC, voltage NUMERIC, ts TIMESTAMPTZ);

-- Stream Data (Cold/Columnar)
CREATE TABLE IF NOT EXISTS vehicle_stream (vehicle_id TEXT NOT NULL, ts TIMESTAMPTZ NOT NULL, soc NUMERIC, kwh_delivered_dc NUMERIC, battery_temp NUMERIC, shard_key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meter_stream (meter_id TEXT NOT NULL, ts TIMESTAMPTZ NOT NULL, kwh_consumed_ac NUMERIC, voltage NUMERIC, shard_key TEXT NOT NULL);


-- 1. ADD THE INDEX HERE (While the table is still 'heap' access method)
-- This helps the system organize data before it gets compressed into columns
CREATE INDEX IF NOT EXISTS idx_vehicle_stream_performance 
ON vehicle_stream (vehicle_id, ts DESC);

-- Shard if not already sharded
SELECT create_distributed_table('vehicle_stream', 'shard_key', shard_count := 64);
SELECT create_distributed_table('meter_stream', 'shard_key', shard_count := 64);

-- Compression
SELECT alter_table_set_access_method('vehicle_stream', 'columnar');
SELECT alter_table_set_access_method('meter_stream', 'columnar');