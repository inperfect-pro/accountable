package accountable.shared

import accountable.TEST_URL
import accountable.TestSetup
import accountable.shared.adapter.inbound.web.projectDecoder
import accountable.shared.adapter.inbound.web.sampleToken
import accountable.shared.adapter.outbound.persistence.DatabaseAddress
import accountable.shared.adapter.outbound.persistence.DatabaseSetup
import accountable.shared.adapter.outbound.persistence.Users
import accountable.shared.application.SampleTeammates
import com.nimbusds.jose.JWSAlgorithm
import com.nimbusds.jose.JWSHeader
import com.nimbusds.jose.crypto.ECDSASigner
import com.nimbusds.jose.jwk.Curve
import com.nimbusds.jose.jwk.JWKSet
import com.nimbusds.jose.jwk.gen.ECKeyGenerator
import com.nimbusds.jwt.JWTClaimsSet
import com.nimbusds.jwt.SignedJWT
import com.sun.net.httpserver.HttpServer
import com.zaxxer.hikari.HikariDataSource
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.jdbc.select
import org.junit.jupiter.api.AfterAll
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.EnumSource
import org.mockito.Mockito.doThrow
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.dao.DataAccessResourceFailureException
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.test.context.bean.override.convention.TestBean
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping
import java.net.InetSocketAddress
import java.time.Instant
import java.util.Date
import java.util.UUID
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

private const val KEY = "sb_publishable_test_key_for_local_testing_only"

@SpringBootTest(properties = [
    "spring.profiles.active=shared-test",
    "DATABASE_URL=${TEST_URL}api_test",
    "SUPABASE_URL=https://test.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY=$KEY",
])
@AutoConfigureMockMvc
@Import(TestSetup::class)
class SignInTest {
    companion object {
        private val key = ECKeyGenerator(Curve.P_256).keyID("test").generate()
        private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
            createContext("/auth/v1/.well-known/jwks.json") { exchange ->
                val body = JWKSet(key.toPublicJWK()).toString().toByteArray()
                exchange.responseHeaders.add("Content-Type", "application/json")
                exchange.sendResponseHeaders(200, body.size.toLong())
                exchange.responseBody.use { it.write(body) }
            }
            start()
        }
        private val issuer = "http://127.0.0.1:${server.address.port}/auth/v1"

        @JvmStatic
        fun databaseAddress() = DatabaseAddress("${TEST_URL}api_test", true)

        @JvmStatic
        fun decoder(): JwtDecoder {
            val project = projectDecoder(issuer)
            val unreachable = projectDecoder("http://127.0.0.1:1/auth/v1")
            return JwtDecoder { (if (keysUnreachable) unreachable else project).decode(it) }
        }

        private var keysUnreachable = false

        @AfterAll
        @JvmStatic
        fun stop() = server.stop(0)
    }

    @TestBean
    lateinit var databaseAddress: DatabaseAddress

    @TestBean
    lateinit var decoder: JwtDecoder

    @MockitoSpyBean
    lateinit var pool: HikariDataSource

    @Autowired
    lateinit var mvc: MockMvc

    @Autowired
    lateinit var mappings: RequestMappingHandlerMapping

    private val id = UUID.randomUUID()

    enum class Invalid { MISSING, EXPIRED, FORGED, ANONYMOUS, NO_EMAIL, FOREIGN, KEY_ONLY, SAMPLE, NO_EXPIRY }

    private fun token(problem: Invalid? = null, email: String = "alex@example.com"): String? {
        when (problem) {
            Invalid.MISSING -> return null
            Invalid.KEY_ONLY -> return KEY
            Invalid.SAMPLE -> return sampleToken(SampleTeammates.all.first())
            else -> Unit
        }
        val claims = JWTClaimsSet.Builder().subject(id.toString())
            .issuer(if (problem == Invalid.FOREIGN) "https://other.example" else issuer)
            .audience("authenticated").claim("role", "authenticated")
            .claim("is_anonymous", problem == Invalid.ANONYMOUS)
        if (problem != Invalid.NO_EMAIL) claims.claim("email", email)
        if (problem != Invalid.NO_EXPIRY) {
            claims.expirationTime(Date.from(Instant.now().plusSeconds(if (problem == Invalid.EXPIRED) -5 else 3600)))
        }
        val signingKey = if (problem == Invalid.FORGED) ECKeyGenerator(Curve.P_256).generate() else key
        val jwt = SignedJWT(JWSHeader.Builder(JWSAlgorithm.ES256).keyID(key.keyID).build(), claims.build())
        jwt.sign(ECDSASigner(signingKey))
        return jwt.serialize()
    }

    @ParameterizedTest
    @EnumSource(Invalid::class)
    fun `every API requires the project's signed-in user`(problem: Invalid) {
        val token = token(problem)
        var routes = 0
        for (mapping in mappings.handlerMethods.keys) {
            for (pattern in mapping.patternValues.filter { it.startsWith("/api/") }) {
                for (method in mapping.methodsCondition.methods) {
                    val request = request(method.asHttpMethod(), pattern.replace("{id}", "1"))
                    if (token != null) request.header("Authorization", "Bearer $token")
                    val response = mvc.perform(request).andReturn().response
                    assertEquals(401, response.status, "$method $pattern")
                    assertContains(response.contentAsString, "Sign in to continue.")
                    routes++
                }
            }
        }
        assertTrue(routes >= 28)
        assertEquals(401, mvc.perform(get("/api/unknown")).andReturn().response.status)
    }

    @Test
    fun `the shared app has no sample sign-in`() {
        val config = mvc.perform(get("/config.json")).andReturn().response.contentAsString
        assertContains(config, KEY)
        assertFalse("teammates" in config)
        assertEquals(404, mvc.perform(post("/auth/v1/token")).andReturn().response.status)
    }

    @Test
    fun `one person across requests with the latest email`(@Autowired transactions: PlatformTransactionManager) {
        for (email in listOf("alex@example.com", "alex@example.com", "changed@example.com")) {
            val request = get("/api/me").header("Authorization", "Bearer ${token(email = email)}")
            val response = mvc.perform(request).andReturn().response
            assertEquals(200, response.status)
            assertContains(response.contentAsString, email)
            TransactionTemplate(transactions).executeWithoutResult {
                assertEquals(email, Users.select(Users.email).where { Users.id eq id }.single()[Users.email])
            }
        }
    }

    @Test
    fun `while the project's keys can't be read, a request says to try again`() {
        keysUnreachable = true
        try {
            val response = mvc.perform(get("/api/me").header("Authorization", "Bearer ${token()}")).andReturn().response

            assertEquals(503, response.status)
            assertContains(response.contentAsString, "Can't check your sign-in. Try again in a minute.")
        } finally {
            keysUnreachable = false
        }
    }

    @Test
    fun `while the database can't be reached, a request says to try again`() {
        doThrow(DataAccessResourceFailureException("Down at 10.0.0.1")).`when`(pool).connection

        val response = mvc.perform(get("/api/me").header("Authorization", "Bearer ${token()}")).andReturn().response

        assertEquals(503, response.status)
        assertEquals(
            """{"errors":{"form":"Can't reach the database. Try again in a minute."}}""",
            response.contentAsString,
        )
    }

    @Test
    fun `a connection that can't be made is an error the web layer knows`() {
        val closed = DatabaseSetup().dataSource(databaseAddress)
        closed.close()

        assertFailsWith<DataAccessResourceFailureException> { closed.connection }
    }
}
