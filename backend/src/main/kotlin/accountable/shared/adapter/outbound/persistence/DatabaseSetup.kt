package accountable.shared.adapter.outbound.persistence

import com.zaxxer.hikari.HikariConfig
import com.zaxxer.hikari.HikariDataSource
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.sqlite.SQLiteConfig
import org.sqlite.SQLiteDataSource
import java.nio.file.Path
import kotlin.io.path.Path
import kotlin.io.path.createDirectories
import kotlin.io.path.exists

private const val DEFAULT_URL = "sqlite:///backend/data/accountable.db"
private const val BUSY_TIMEOUT_MS = 5_000

/**
 * An SQLite address: sqlite:/// and then a path, relative to where the app runs or absolute.
 * Without a path, the database is in memory.
 */
class DatabaseAddress(
    val url: String,
) {
    init {
        require(url.startsWith("sqlite://")) { "DATABASE_URL must start with sqlite:///" }
    }

    private val name = url.removePrefix("sqlite://").removePrefix("/").ifEmpty { ":memory:" }
    val file: Path? = if (name == ":memory:") null else Path(name)
    val jdbcUrl = "jdbc:sqlite:$name"

    /** Asked before anything connects: connecting creates the file. */
    val isNew = file != null && !file.exists()
}

@Configuration
class DatabaseSetup {
    @Bean
    fun databaseAddress(
        @Value("\${DATABASE_URL:}") url: String,
    ) = DatabaseAddress(url.ifEmpty { DEFAULT_URL })

    @Bean
    fun dataSource(address: DatabaseAddress): HikariDataSource {
        address.file
            ?.toAbsolutePath()
            ?.parent
            ?.createDirectories()
        val settings = SQLiteConfig()
        // SQLite leaves foreign keys off unless each connection asks.
        settings.enforceForeignKeys(true)
        settings.busyTimeout = BUSY_TIMEOUT_MS
        val sqlite = SQLiteDataSource(settings).apply { url = address.jdbcUrl }
        return HikariDataSource(
            HikariConfig().apply {
                dataSource = sqlite
                // SQLite has one writer at a time, so requests take turns instead of locking each other out.
                maximumPoolSize = 1
                // An SQLite connection doesn't go stale, and a database in memory lives as long as its connection.
                maxLifetime = 0
            },
        )
    }
}
