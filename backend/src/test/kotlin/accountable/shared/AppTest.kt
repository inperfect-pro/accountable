package accountable.shared

import accountable.ApiTest
import accountable.App
import accountable.TEST_URL
import accountable.freshDatabase
import accountable.shared.adapter.inbound.cli.seedUsage
import accountable.shared.application.SampleDataReset
import accountable.shared.application.Storage
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.getBean
import org.springframework.boot.WebApplicationType
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.context.ConfigurableApplicationContext
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull

class AppTest : ApiTest() {
    @Test
    fun `pages forward to the app with security headers, API misses do not`() {
        for (page in listOf("/", "/contacts/23", "/some/other/page")) {
            val response = mvc.perform(MockMvcRequestBuilders.get(page))
                .andReturn().response
            assertEquals("/index.html", response.forwardedUrl)
            val policy = response.getHeader("Content-Security-Policy").orEmpty()
            assertContains(policy, "default-src 'self'")
            assertContains(policy, "frame-ancestors 'none'")
            assertEquals("nosniff", response.getHeader("X-Content-Type-Options"))
        }
        assertEquals(404, get("unknown").status)
        assertEquals(403, send(HttpMethod.GET, "me", headers = mapOf("Origin" to "https://other.example")).status)
        assertEquals(200, send(HttpMethod.GET, "/health", headers = mapOf("Host" to "other.example")).status)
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
    fun `the log of a start never shows the database's address`(output: CapturedOutput) {
        app { _, _, _, _ -> }

        assertContains(output.all, "HikariPool")
        assertFalse("jdbc:postgresql" in output.all)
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
