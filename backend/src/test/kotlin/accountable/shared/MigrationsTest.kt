package accountable.shared

import accountable.crm.adapter.outbound.persistence.CrmTables
import accountable.freshDatabase
import accountable.shared.adapter.outbound.persistence.Users
import accountable.testDatabase
import org.flywaydb.core.Flyway
import org.flywaydb.core.api.FlywayException
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path
import kotlin.io.path.writeText
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class MigrationsTest {
    private fun flyway(vararg extra: String) = Flyway.configure()
        .dataSource("jdbc:postgresql://127.0.0.1:5433/migration_test", "postgres", "local")
        .defaultSchema("accountable_history")
        .locations("classpath:db/migration", *extra)
        .load()

    @BeforeEach
    fun start() = freshDatabase("migration_test")

    @Test
    fun `new database, second start and every column`() {
        val migrations = flyway()
        assertTrue(migrations.configuration.isCleanDisabled)
        assertEquals(2, migrations.migrate().migrationsExecuted)
        assertEquals(0, migrations.migrate().migrationsExecuted)
        val tables = CrmTables().crmModuleTables().tables.toList() + Users
        val expected = tables.flatMap { table -> table.columns.map { "${table.tableName}.${it.name}" } }
        testDatabase("migration_test") {
            val result = executeQuery(
                """SELECT table_name, column_name FROM information_schema.columns
                   WHERE table_schema='public' AND table_name <> 'flyway_schema_history'""",
            )
            val actual = buildSet {
                while (result.next()) add("${result.getString(1)}.${result.getString(2)}")
            }
            assertEquals(expected.toSet(), actual)
        }
    }

    @Test
    fun `a failing migration leaves no changes`(@TempDir folder: Path) {
        val script = folder.resolve("V3__fails.sql")
        script.writeText("CREATE TABLE public.partial(id int); SELECT 1/0;")
        assertThrows<FlywayException> { flyway("filesystem:$folder").migrate() }
        testDatabase("migration_test") {
            assertFalse(executeQuery("SELECT 1 WHERE to_regclass('public.partial') IS NOT NULL").next())
        }
        assertEquals(0, flyway().migrate().migrationsExecuted)
    }

    @Test
    fun `all tables including history have RLS and browser roles have no grants even on future tables`() {
        testDatabase("migration_test") {
            execute("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated")
        }
        flyway().migrate()
        testDatabase("migration_test") {
            execute("CREATE TABLE future(id int)")
            val rows = executeQuery(
                """SELECT tablename, rowsecurity, rolname,
                   has_table_privilege(rolname, quote_ident(schemaname) || '.' || quote_ident(tablename), 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                   FROM pg_tables CROSS JOIN pg_roles WHERE schemaname IN ('public','accountable_history') AND rolname IN ('anon','authenticated')""",
            )
            var count = 0
            while (rows.next()) {
                val table = rows.getString(1)
                if (table != "future") assertTrue(rows.getBoolean(2), table)
                assertFalse(rows.getBoolean(4), "$table for ${rows.getString(3)}")
                count++
            }
            assertEquals(14, count)
        }
    }
}
