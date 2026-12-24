package accountable.shared

import accountable.ApiTest
import accountable.App
import accountable.TEST_URL
import accountable.freshDatabase
import accountable.shared.adapter.inbound.cli.seedUsage
import accountable.shared.adapter.outbound.persistence.DatabaseAddress
import accountable.shared.application.SampleDataReset
import accountable.shared.application.Storage
import accountable.testDatabase
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.config.BeanDefinitionCustomizer
import org.springframework.beans.factory.getBean
import org.springframework.boot.WebApplicationType
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.context.ConfigurableApplicationContext
import org.springframework.context.support.GenericApplicationContext
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import java.util.function.Supplier
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFails
import kotlin.test.assertFalse
import kotlin.test.assertNull

class AppTest : ApiTest() {
    @Test
    fun `every page address gets the app with security headers, API misses do not`() {
        val pages = listOf("/", "/contacts/23", "/some/other/page", "/unknown.page", "/a.b/c.pdf", "/assets", "/auth")
        for (page in pages) {
            val response = mvc.perform(MockMvcRequestBuilders.get(page))
                .andReturn().response
            assertEquals(200, response.status, page)
            // The mock server only notes that "/" goes on to the app.
            if (page == "/") assertEquals("index.html", response.forwardedUrl?.removePrefix("/"))
            else assertContains(response.contentAsString, "Stands in for the built frontend", message = page)
            val policy = response.getHeader("Content-Security-Policy").orEmpty()
            assertContains(policy, "default-src 'self'")
            assertContains(policy, "frame-ancestors 'none'")
            assertEquals("nosniff", response.getHeader("X-Content-Type-Options"))
        }
        for (missing in listOf("unknown", "unknown.page", "/assets/gone.js")) assertEquals(404, get(missing).status, missing)
        assertEquals(403, send(HttpMethod.GET, "me", headers = mapOf("Origin" to "https://other.example")).status)
        assertEquals(200, send(HttpMethod.GET, "/health", headers = mapOf("Host" to "other.example")).status)
    }

    @Test
    fun `browsers keep the built files, whose names change with each build, and nothing else`() {
        fun caching(path: String) = mvc.perform(MockMvcRequestBuilders.get(path)).andReturn().response.getHeader("Cache-Control")

        assertEquals("max-age=31536000, public, immutable", caching("/assets/built-for-tests.js"))
        for (path in listOf("/", "/assets/gone.js", "/config.json", "/api/me")) {
            assertContains(caching(path).orEmpty(), "no-store", message = path)
        }
    }

    @Test
    fun `sample sign-in accepts only listed teammates and can refresh`() {
        val config = get("/config.json")
        assertEquals(3, config["teammates"].size())
        val email = config["teammates"][0].stringValue()
        val password = config["password"].stringValue()
        val path = "/auth/v1/token?grant_type=password"
        assertEquals(400, post(path, "email" to email, "password" to "wrong").status)
        // Supabase's library adds this object to every sign-in.
        val signedIn =
            post(path, "email" to email, "password" to password, "gotrue_meta_security" to mapOf<String, String>())
        assertEquals(200, signedIn.status)
        val refreshed = post("/auth/v1/token?grant_type=refresh_token", "refresh_token" to signedIn["refresh_token"].stringValue())
        assertEquals(signedIn["access_token"], refreshed["access_token"])
        assertEquals(email, get("me")["email"].stringValue())
        assertEquals(204, post("/auth/v1/logout").status)
    }

    @Test
    fun `health answers`() {
        val reply = get("/health")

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
            assertEquals(200, send(HttpMethod.GET, "me", headers = mapOf("Host" to host)).status)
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

@ExtendWith(OutputCaptureExtension::class)
class StartAndSeedTest {
    private val url = "${TEST_URL}startup_test"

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
        val builder = SpringApplicationBuilder(App::class.java).web(WebApplicationType.NONE).profiles("local")
        if ("seed" in args) builder.profiles("seed")
        // As an argument, which wins over a DATABASE_URL set in the shell. The builder's properties don't.
        return builder.run(*args, "--DATABASE_URL=$url")
    }

    @Test
    fun `a new database gets the sample data, and an emptied one stays empty on restart`() {
        freshDatabase("startup_test")
        app { counts, _, storage, transaction ->
            assertEquals(45, counts()["contacts"])
            transaction.executeWithoutResult { storage.empty() }
        }

        app { counts, _, _, _ -> assertEquals(setOf(0L), counts().values.toSet()) }
    }

    @Test
    fun `two first starts at the same moment load the sample data once`() {
        app { counts, sampleData, storage, transaction ->
            transaction.executeWithoutResult { storage.empty() }
            testDatabase("startup_test") { execute("DELETE FROM users") }
            val start = CyclicBarrier(2)
            Executors.newFixedThreadPool(2).use { pool ->
                List(2) { pool.submit { start.await().also { sampleData.prepare() } } }.forEach { it.get() }
            }

            assertEquals(45, counts()["contacts"])
        }
    }

    @Test
    fun `the log of a start never shows the database's address`(output: CapturedOutput) {
        app { _, _, _, _ -> }

        assertContains(output.all, "HikariPool")
        assertFalse("jdbc:postgresql" in output.all)
    }

    @Test
    fun `clearing samples never migrates, and says so when the database is behind`(output: CapturedOutput) {
        fun clearSamples() =
            SpringApplicationBuilder(App::class.java).web(WebApplicationType.NONE).profiles("clear-samples")
                // The shared app's settings, with this computer's database in place of the one they name.
                .initializers({ context ->
                    val primary = BeanDefinitionCustomizer { it.isPrimary = true }
                    val address = Supplier { DatabaseAddress(url, true) }
                    (context as GenericApplicationContext)
                        .registerBean("testAddress", DatabaseAddress::class.java, address, primary)
                })
                .run(
                    "clear-samples",
                    "--DATABASE_URL=postgresql://user:password@db.example:5432/postgres",
                    "--SUPABASE_URL=https://example.supabase.co",
                    "--SUPABASE_PUBLISHABLE_KEY=sb_publishable_test_key_for_local_testing_only",
                ).close()

        freshDatabase("startup_test")
        val refused = generateSequence<Throwable>(assertFails { clearSamples() }) { it.cause }.last()
        assertEquals("The database is older than this version of the app. Nothing was changed. Run npm start first.", refused.message)
        testDatabase("startup_test") {
            assertFalse(executeQuery("SELECT 1 FROM pg_tables WHERE schemaname IN ('public', 'accountable_history')").next())
        }

        app { _, _, storage, transaction -> transaction.executeWithoutResult { storage.empty() } }
        clearSamples()
        assertContains(output.out, "There are no samples to clear.")
    }

    @Test
    fun `the seed command prints the counts and the database`(output: CapturedOutput) {
        app("seed") { counts, _, _, _ -> assertEquals(45, counts()["contacts"]) }

        assertContains(output.out, "Loaded 17 organizations, 45 contacts, 40 deals, 121 activities")
        assertContains(output.out, "Database: 127.0.0.1:5433/startup_test")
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
}
