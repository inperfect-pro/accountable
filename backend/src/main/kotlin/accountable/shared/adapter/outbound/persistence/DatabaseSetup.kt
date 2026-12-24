package accountable.shared.adapter.outbound.persistence

import com.zaxxer.hikari.HikariConfig
import com.zaxxer.hikari.HikariDataSource
import org.postgresql.ds.PGSimpleDataSource
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Profile
import org.springframework.dao.DataAccessResourceFailureException
import java.net.URI
import java.nio.file.Files
import java.sql.Connection
import java.sql.SQLException

private const val LOCAL_URL = "postgresql://postgres:local@127.0.0.1:5433/accountable"

class DatabaseAddress(url: String, local: Boolean) {
    private val uri = runCatching { URI(url.ifEmpty { if (local) LOCAL_URL else "" }) }.getOrNull()
    private val address = requireNotNull(uri?.takeIf(::valid)) { "Check DATABASE_URL." }

    init {
        require(!local || address.host in setOf("localhost", "127.0.0.1")) {
            "Development and seed require a DATABASE_URL on this computer."
        }
    }

    private fun valid(value: URI) =
        value.scheme == "postgresql" && value.host != null && value.port in 1..65535 &&
            value.rawPath.matches(Regex("/[a-zA-Z0-9_]+")) && value.rawUserInfo?.matches(Regex("[^:]+:.+")) == true &&
            value.query == null && value.fragment == null

    val display = "${address.host}:${address.port}${address.path}"

    val source = PGSimpleDataSource().apply {
        serverNames = arrayOf(address.host)
        portNumbers = intArrayOf(address.port)
        databaseName = address.path.drop(1)
        user = address.userInfo.substringBefore(':')
        password = address.userInfo.substringAfter(':')
        setReWriteBatchedInserts(true)
        setSslMode(if (local) "disable" else "verify-full")
        connectTimeout = 5
        if (!local) {
            val certificate = DatabaseAddress::class.java.getResourceAsStream("/supabase-ca.crt")
            if (certificate != null) {
                val path = Files.createTempFile("accountable-ca", ".crt")
                path.toFile().deleteOnExit()
                certificate.use { Files.write(path, it.readBytes()) }
                setSslRootCert(path.toString())
            } else {
                setSslfactory("org.postgresql.ssl.DefaultJavaSSLFactory")
            }
        }
    }
}

/** Says that the database can't be reached in a way that other layers can handle: they don't know SQL's errors. */
private class ConnectionPool(config: HikariConfig) : HikariDataSource(config) {
    override fun getConnection(): Connection =
        try {
            super.getConnection()
        } catch (error: SQLException) {
            throw DataAccessResourceFailureException("Can't reach the database.", error)
        }
}

@Configuration
class DatabaseSetup {
    @Bean
    fun dataSource(address: DatabaseAddress): HikariDataSource =
        ConnectionPool(
            HikariConfig().apply {
                dataSource = address.source
                maximumPoolSize = 4
                minimumIdle = 1
                connectionTimeout = 5_000
            },
        )

    /** Clearing the samples changes nothing before the question is answered, so it leaves migrations to `npm start`. */
    @Bean
    @Profile("clear-samples")
    fun checkWithoutMigrating() =
        FlywayMigrationStrategy { flyway ->
            check(flyway.info().pending().isEmpty()) {
                "The database is older than this version of the app. Nothing was changed. Run npm start first."
            }
            flyway.validate()
        }
}
