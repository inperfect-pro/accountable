package accountable.shared.adapter.outbound.persistence

import com.zaxxer.hikari.HikariConfig
import com.zaxxer.hikari.HikariDataSource
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.context.properties.source.InvalidConfigurationPropertyValueException
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.sqlite.SQLiteConfig
import org.sqlite.SQLiteDataSource
import java.nio.file.Path
import kotlin.io.path.Path
import kotlin.io.path.createDirectories
import kotlin.io.path.exists

private const val DEFAULT_URL = "sqlite:///backend/data/accountable.db"

/** Only the project's main folder has this file. */
private const val IN_MAIN_FOLDER = "backend/build.gradle.kts"
private const val BUSY_TIMEOUT_MS = 5_000

/**
 * An SQLite address: sqlite:/// and then a path, relative to where the app runs or absolute.
 * Without a path, the database is in memory.
 */
class DatabaseAddress(
    val url: String,
) {
    private val name = url.removePrefix("sqlite://").removePrefix("/").ifEmpty { ":memory:" }

    init {
        if (!url.startsWith("sqlite://")) refuse(url, "It must start with sqlite:///.")
        // SQLite's driver would act on either, and open another file than the one in [file].
        if ('?' in name) refuse(url, "It can't have options (from the ? on).")
        if (name.startsWith("file:")) refuse(url, "Give the path without file:.")
    }

    val file: Path? = if (name == ":memory:") null else Path(name)
    val jdbcUrl = "jdbc:sqlite:$name"

    /** Asked before anything connects: connecting creates the file. */
    val isNew = file != null && !file.exists()
}

/** The database at [url] or, without one, the default, which is in the project's main folder. */
fun addressFor(
    url: String,
    startedIn: Path,
): DatabaseAddress {
    // Anywhere else, the app would make a new database, and the user's records would seem to be gone.
    if (url.isEmpty() && !startedIn.resolve(IN_MAIN_FOLDER).exists()) {
        refuse(
            url,
            "Without it, the app must start in the project's main folder, but it started in " +
                "${startedIn.toAbsolutePath()}. Start it there, or set DATABASE_URL to sqlite:///path/to/file.db.",
        )
    }
    return DatabaseAddress(url.ifEmpty { DEFAULT_URL })
}

/** Stops the start. Spring shows the reason in place of a stack trace. */
private fun refuse(
    url: String,
    reason: String,
): Nothing = throw InvalidConfigurationPropertyValueException("DATABASE_URL", url, reason)

@Configuration
class DatabaseSetup {
    @Bean
    fun databaseAddress(
        @Value("\${DATABASE_URL:}") url: String,
    ) = addressFor(url, startedIn = Path(""))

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
