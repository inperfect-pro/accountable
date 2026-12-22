package accountable.shared

import accountable.ApiTest
import accountable.App
import accountable.crm.application.DealFields
import accountable.crm.application.Deals
import accountable.crm.domain.Stage
import accountable.shared.adapter.inbound.cli.seedUsage
import accountable.shared.adapter.outbound.persistence.DatabaseAddress
import accountable.shared.adapter.outbound.persistence.addressFor
import accountable.shared.application.Field
import accountable.shared.application.SampleDataReset
import accountable.shared.application.Storage
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.junit.jupiter.api.io.TempDir
import org.springframework.beans.BeansException
import org.springframework.beans.factory.getBean
import org.springframework.boot.WebApplicationType
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.boot.context.properties.source.InvalidConfigurationPropertyValueException
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.context.ConfigurableApplicationContext
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import java.nio.file.Path
import java.sql.DriverManager
import java.time.Instant
import java.time.LocalDate
import kotlin.io.path.createDirectories
import kotlin.io.path.createFile
import kotlin.io.path.exists
import kotlin.io.path.listDirectoryEntries
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull

class AppTest : ApiTest() {
    @Test
    fun `health answers`() {
        val reply = get("health")

        assertEquals(200, reply.status)
        assertEquals(json(mapOf("status" to "ok")), reply.json)
    }

    @Test
    fun `a request for another host name is refused`() {
        createOrganization("name" to "Private Ltd")

        for (host in listOf("attacker.example:8000", "localhost.attacker.example", "[::1]:8000")) {
            val reply = send(HttpMethod.GET, "organizations", headers = mapOf("Host" to host))

            assertEquals(400, reply.status)
            assertFalse("Private Ltd" in reply.text)
        }
    }

    @Test
    fun `localhost and 127-0-0-1 with a port are served`() {
        for (host in listOf("localhost:5173", "127.0.0.1:8000")) {
            assertEquals(200, send(HttpMethod.GET, "health", headers = mapOf("Host" to host)).status)
        }
    }

    @Test
    fun `validation errors name each field in plain English`() {
        assertErrors(
            post("deals", "name" to "  ", "value_cents" to -1),
            "name" to "This field is required.",
            "value_cents" to "Must be 0 or more.",
            "close_date" to "This field is required.",
        )
    }

    @Test
    fun `a value over the limit is refused in dollars`() {
        assertErrors(
            post("deals", "name" to "Big", "value_cents" to 10_000_000_000_001, "close_date" to "2026-07-01"),
            "value_cents" to "Enter an amount up to $100,000,000,000.",
        )
    }

    @Test
    fun `a missing record is a 404`() {
        val reply = get("contacts/999")

        assertEquals(404, reply.status)
        assertEquals(json(mapOf("errors" to mapOf("form" to "This contact no longer exists."))), reply.json)
    }

    @Test
    fun `an address with nothing at it is a 404, and an action it doesn't have a 405`() {
        assertEquals(404, get("nothing").status)
        assertEquals(405, delete("pipeline").status)
    }

    @Test
    fun `a body that isn't a JSON object is refused as a whole`() {
        val refused = "form" to "Send the data as a JSON object."

        assertErrors(send(HttpMethod.POST, "organizations", """{"name": """), refused)
        assertErrors(send(HttpMethod.POST, "organizations", """["name"]"""), refused)
        assertErrors(send(HttpMethod.POST, "organizations"), refused)
        // What a form on another web site could send.
        assertErrors(send(HttpMethod.POST, "organizations", """{"name": "A"}""", MediaType.TEXT_PLAIN), refused)
    }

    @Test
    fun `a wrong id in the address is listed with the rest`() {
        assertErrors(
            patch("contacts/abc", "email" to "lena", "organization_id" to 999),
            "contact_id" to "Enter a whole number.",
            "email" to "Enter an email address like name@company.com.",
            "organization_id" to "That organization no longer exists.",
        )
        assertErrors(get("deals/abc"), "deal_id" to "Enter a whole number.")
    }
}

/** Each test starts apps of its own, on a file. */
@ExtendWith(OutputCaptureExtension::class)
class StartAndSeedTest {
    @TempDir
    lateinit var folder: Path

    private val url get() = "sqlite:///$folder/new/test.db"

    private fun <T> app(
        vararg args: String,
        use: (counts: () -> Map<String, Long>, sampleData: SampleDataReset, storage: Storage, TransactionTemplate) -> T,
    ): T {
        return start(*args).use { context ->
            val storage = context.getBean<Storage>()
            val transaction = TransactionTemplate(context.getBean<PlatformTransactionManager>())
            use({ transaction.execute { storage.counts() } }, context.getBean(), storage, transaction)
        }
    }

    private fun start(
        vararg args: String,
        url: String = this.url,
    ): ConfigurableApplicationContext {
        val builder = SpringApplicationBuilder(App::class.java).web(WebApplicationType.NONE)
        if ("seed" in args) builder.profiles("seed")
        // As an argument, which wins over a DATABASE_URL set in the shell. The builder's properties don't.
        return builder.run(*args, "--DATABASE_URL=$url")
    }

    @Test
    fun `these tests leave a database that DATABASE_URL already names alone`() {
        val yours = folder.resolve("yours.db")
        // Stands in for the shell's variable, which a running program can't set, and is stronger than it.
        System.setProperty("DATABASE_URL", "sqlite:///$yours")
        try {
            app { counts, _, _, _ -> assertEquals(45, counts()["contacts"]) }
        } finally {
            System.clearProperty("DATABASE_URL")
        }

        assertFalse(yours.exists())
    }

    @Test
    fun `a new database gets the sample data, and an emptied one stays empty on restart`() {
        app { counts, _, storage, transaction ->
            assertEquals(45, counts()["contacts"])
            transaction.executeWithoutResult { storage.empty() }
        }

        app { counts, _, _, _ -> assertEquals(setOf(0L), counts().values.toSet()) }
    }

    @Test
    fun `a database made by the Python backend opens with its data, and takes changes`() {
        val file = checkNotNull(DatabaseAddress(url).file).also { it.parent.createDirectories() }
        val script = checkNotNull(javaClass.getResource("/python-database.sql")).readText()
        DriverManager.getConnection("jdbc:sqlite:$file").use { connection ->
            connection.createStatement().use { it.executeUpdate(script) }
        }

        app { counts, _, _, _ ->
            assertEquals(mapOf("organizations" to 4L, "contacts" to 6L, "deals" to 3L, "activities" to 8L), counts())
        }
        start().use { context ->
            val deals = context.getBean<Deals>()
            val deal = deals.get(1)
            assertEquals("Intake forms", deal.name)
            assertEquals(Instant.parse("2025-12-07T08:30:00Z"), deal.createdAt)
            assertEquals(LocalDate.of(2026, 1, 26), deal.closeDate)

            deals.update(1, DealFields(stage = Field.Given(Stage.WON)))

            assertEquals(Stage.WON, deals.get(1).stage)
            assertEquals(Instant.parse("2025-12-07T08:30:00Z"), deals.get(1).createdAt)
        }
    }

    @Test
    fun `the seed command prints the counts and the database`(output: CapturedOutput) {
        app("seed") { counts, _, _, _ -> assertEquals(45, counts()["contacts"]) }

        assertContains(output.out, "Loaded 17 organizations, 45 contacts, 40 deals, 121 activities")
        assertContains(output.out, "Database: $url")
    }

    @Test
    fun `the seed command loads the large set when asked`() {
        app("seed", "--large") { counts, _, _, _ -> assertEquals(20_000, counts()["activities"]) }
    }

    @Test
    fun `the seed command refuses an option it doesn't have`() {
        assertNull(seedUsage(emptyList()))
        assertNull(seedUsage(listOf("--large")))
        assertEquals("Unknown: --lagre large. The only option is --large.", seedUsage(listOf("--lagre", "large")))
    }

    @Test
    fun `an address is an SQLite file or a database in memory`() {
        assertEquals(Path.of("data/a.db"), DatabaseAddress("sqlite:///data/a.db").file)
        assertEquals(Path.of("/data/a.db"), DatabaseAddress("sqlite:////data/a.db").file)
        assertNull(DatabaseAddress("sqlite://").file)
        assertNull(DatabaseAddress("sqlite:///:memory:").file)
    }

    @Test
    fun `an address with options, or of another kind, is refused`() {
        for (url in listOf(
            "postgresql://localhost/a",
            "sqlite:///data/a.db?timeout=10",
            "sqlite:///data/a.db?journal_mode=WAL",
            "sqlite:///file:data/a.db",
        )) {
            assertThrows<InvalidConfigurationPropertyValueException>(url) { DatabaseAddress(url) }
        }
    }

    @Test
    fun `a refused address stops the start with the reason, and makes no file`(output: CapturedOutput) {
        assertThrows<BeansException> { start(url = "sqlite:///$folder/a.db?timeout=10").close() }

        assertContains(output.all, "APPLICATION FAILED TO START")
        assertContains(output.all, "It can't have options (from the ? on).")
        assertEquals(emptyList(), folder.listDirectoryEntries())
    }

    @Test
    fun `without an address, the app starts only in the project's main folder`() {
        val refusal = assertThrows<InvalidConfigurationPropertyValueException> { addressFor("", folder) }
        assertContains(refusal.reason.orEmpty(), "$folder")
        assertEquals(Path.of("a.db"), addressFor("sqlite:///a.db", folder).file)

        folder.resolve("backend").createDirectories().resolve("build.gradle.kts").createFile()

        assertEquals(Path.of("backend/data/accountable.db"), addressFor("", folder).file)
    }
}
