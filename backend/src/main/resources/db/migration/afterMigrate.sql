-- Flyway releases the lock on its own table only after the migration.
ALTER TABLE accountable_history.flyway_schema_history ENABLE ROW LEVEL SECURITY;
