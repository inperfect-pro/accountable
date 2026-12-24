package accountable.shared

import accountable.App
import accountable.shared.adapter.outbound.persistence.DatabaseAddress
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.mock.env.MockEnvironment
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFalse

@ExtendWith(OutputCaptureExtension::class)
class SettingsTest {
    @Test
    fun `local defaults and overrides display only the host port and database`() {
        assertEquals("127.0.0.1:5433/accountable", DatabaseAddress("", local = true).display)
        val address = DatabaseAddress("postgresql://dev:p%40ss@localhost:5432/other", local = true)
        assertEquals("localhost:5432/other", address.display)
        assertEquals("p@ss", address.source.password)
    }

    @Test
    fun `malformed addresses never include the password in the reason`() {
        for (host in listOf("localhost:0/db", "localhost:5432/db?options=x", "local host:5432/db", "localhost")) {
            val error = assertThrows<IllegalArgumentException> {
                DatabaseAddress("postgresql://dev:visibilityProbe37@$host", local = true)
            }
            assertContains(error.message.orEmpty(), "DATABASE_URL")
            assertFalse("visibilityProbe37" in error.stackTraceToString())
        }
    }

    @Test
    fun `dev refuses a remote database before connecting`(output: CapturedOutput) {
        refusesRemote(output, "local")
    }

    @Test
    fun `seed refuses a remote database before connecting`(output: CapturedOutput) {
        refusesRemote(output, "local", "seed")
    }

    private fun refusesRemote(output: CapturedOutput, vararg profiles: String) {
        val env = MockEnvironment().withProperty("DATABASE_URL", "postgresql://dev:visibilityProbe37@localhost.example:5432/team")
        env.setActiveProfiles(*profiles)
        val app = App()
        val error = assertThrows<IllegalArgumentException> { app.databaseAddress(env, app.signInSettings(env)) }
        assertContains(error.stackTraceToString(), "DATABASE_URL on this computer")
        assertFalse("visibilityProbe37" in output.all + error.stackTraceToString())
    }

    @Test
    fun `shared settings are validated together before connecting`() {
        val app = App()
        val names = listOf("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
        for (value in listOf("", "not valid")) {
            val env = MockEnvironment()
            names.forEach { env.setProperty(it, value) }
            val error = assertThrows<IllegalArgumentException> { app.databaseAddress(env, app.signInSettings(env)) }
            names.forEach { assertContains(error.message.orEmpty(), it) }
        }
    }
}
