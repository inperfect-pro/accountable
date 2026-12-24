package accountable

import accountable.shared.adapter.inbound.web.sampleToken
import accountable.shared.application.SampleTeammates
import accountable.shared.application.Storage
import org.junit.jupiter.api.BeforeEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.boot.webmvc.test.autoconfigure.MockMvcBuilderCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.context.annotation.Primary
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZoneOffset
import kotlin.test.assertEquals

val TODAY: LocalDate = LocalDate.of(2026, 6, 15)

/** Noon in UTC on [today], which is Jun 15, 2026 at the start of every test. */
class TestClock : Clock() {
    var today: LocalDate = TODAY

    override fun instant(): Instant = today.atTime(LocalTime.NOON).toInstant(ZoneOffset.UTC)

    override fun getZone(): ZoneId = ZoneId.of("America/New_York")

    override fun withZone(zone: ZoneId) = error("Not used")
}

@TestConfiguration
class TestSetup {
    @Bean
    @Primary
    fun testClock() = TestClock()

    @Bean
    fun asTheBrowserAsks() = MockMvcBuilderCustomizer { it.defaultRequest(get("/").header("Host", "localhost")) }
}

/** A response: its status and its JSON, which is a missing node when there is no body. */
class Reply(
    val status: Int,
    val json: JsonNode,
    val text: String,
) {
    operator fun get(name: String): JsonNode = json[name]

    val id get() = json["id"].longValue()
}

/** Tests through the API, on a database of its own that is empty at the start of every test. */
@SpringBootTest(properties = ["DATABASE_URL=${TEST_URL}api_test", "spring.profiles.active=local"])
@AutoConfigureMockMvc
@Import(TestSetup::class)
abstract class ApiTest {
    @Autowired
    protected lateinit var clock: TestClock

    @Autowired
    protected lateinit var storage: Storage

    @Autowired
    protected lateinit var transactions: PlatformTransactionManager

    @Autowired
    protected lateinit var mvc: MockMvc

    @Autowired
    private lateinit var mapper: JsonMapper

    protected var person = SampleTeammates.all.first()
    private var made = 0

    @BeforeEach
    fun startEmpty() {
        clock.today = TODAY
        inTransaction { storage.empty() }
    }

    protected fun <T : Any> inTransaction(work: () -> T): T = TransactionTemplate(transactions).execute { work() }

    /** The JSON that [value] is sent as. */
    protected fun json(value: Any?): JsonNode = mapper.readTree(mapper.writeValueAsString(value))

    protected fun send(
        method: HttpMethod,
        path: String,
        body: String? = null,
        contentType: MediaType = MediaType.APPLICATION_JSON,
        headers: Map<String, String> = emptyMap(),
        params: Map<String, Any> = emptyMap(),
    ): Reply {
        val request = request(method, if (path.startsWith("/")) path else "/api/$path")
        if (!path.startsWith("/")) request.header("Authorization", "Bearer ${sampleToken(person)}")
        headers.forEach { (name, value) -> request.header(name, value) }
        params.forEach { (name, value) -> request.param(name, value.toString()) }
        if (body != null) request.contentType(contentType).content(body)
        val response = mvc.perform(request).andReturn().response
        val text = response.contentAsString
        val isJson = response.contentType.orEmpty().startsWith(MediaType.APPLICATION_JSON_VALUE)
        return Reply(response.status, if (isJson) mapper.readTree(text) else mapper.missingNode(), text)
    }

    protected fun get(
        path: String,
        vararg params: Pair<String, Any>,
    ) = send(HttpMethod.GET, path, params = params.toMap())

    private fun currentVersion(path: String) = get(path).json.path("version").asLong(1)

    protected fun post(
        path: String,
        vararg fields: Pair<String, Any?>,
    ): Reply {
        val version = if (path.endsWith("/move")) mapOf("version" to currentVersion(path.removeSuffix("/move"))) else emptyMap()
        return send(HttpMethod.POST, path, mapper.writeValueAsString(version + fields.toMap()))
    }

    protected fun patch(
        path: String,
        vararg fields: Pair<String, Any?>,
    ) = send(HttpMethod.PATCH, path, mapper.writeValueAsString(mapOf("version" to currentVersion(path)) + fields.toMap()))

    protected fun delete(path: String) = send(HttpMethod.DELETE, path, params = mapOf("version" to currentVersion(path)))

    /** The names on the first page of a list. */
    protected fun names(
        path: String,
        vararg params: Pair<String, Any>,
    ): List<String> {
        val reply = get(path, *params)
        assertEquals(200, reply.status, reply.text)
        return reply["items"].values().map { it["name"].stringValue() }
    }

    protected fun assertErrors(
        reply: Reply,
        vararg errors: Pair<String, String>,
    ) {
        assertEquals(json(mapOf("errors" to errors.toMap())), reply.json, reply.text)
        assertEquals(422, reply.status)
    }

    protected fun createOrganization(vararg fields: Pair<String, Any?>) = create("organizations", *fields)

    protected fun createContact(vararg fields: Pair<String, Any?>) = create("contacts", *fields)

    protected fun createDeal(vararg fields: Pair<String, Any?>) =
        create("deals", "value_cents" to 100_000, "close_date" to "2026-09-01", *fields)

    protected fun createActivity(vararg fields: Pair<String, Any?>) =
        create("activities", "type" to "note", "description" to "Spoke on the phone.", *fields)

    private fun create(
        path: String,
        vararg fields: Pair<String, Any?>,
    ): Reply {
        made += 1
        val reply = post(path, "name" to "$path $made", *fields)
        assertEquals(201, reply.status, reply.text)
        return reply
    }
}
