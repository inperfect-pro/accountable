package accountable

import java.sql.DriverManager
import java.sql.Statement

const val TEST_URL = "postgresql://postgres:local@127.0.0.1:5433/"

fun <T> testDatabase(name: String, action: Statement.() -> T): T {
    require(name in setOf("migration_test", "startup_test"))
    return DriverManager.getConnection("jdbc:postgresql://127.0.0.1:5433/$name", "postgres", "local").use {
        it.createStatement().use(action)
    }
}

fun freshDatabase(name: String) {
    testDatabase(name) {
        execute("DROP SCHEMA IF EXISTS accountable_history CASCADE")
        execute("DROP SCHEMA public CASCADE")
        execute("CREATE SCHEMA public")
    }
}
