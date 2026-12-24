package accountable

import accountable.shared.adapter.inbound.cli.seedUsage
import accountable.shared.adapter.inbound.web.SignInSettings
import accountable.shared.adapter.outbound.persistence.DatabaseAddress
import org.springframework.boot.WebApplicationType
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.context.annotation.Bean
import org.springframework.core.env.Environment
import java.time.Clock
import kotlin.system.exitProcess

@SpringBootApplication
class App {
    @Bean
    fun clock(): Clock = Clock.systemDefaultZone()

    @Bean
    fun signInSettings(env: Environment): SignInSettings {
        val local = env.matchesProfiles("local")
        require(!local || !env.matchesProfiles("render")) { "Sample sign-in is unavailable on Render." }
        require(!local || !env.matchesProfiles("clear-samples")) { "Clear samples requires the shared database." }
        require(local || !env.matchesProfiles("seed")) { "Seed requires a local database." }
        if (local) return SignInSettings(true, "", "")
        return SignInSettings(false, env.getProperty("SUPABASE_URL", ""), env.getProperty("SUPABASE_PUBLISHABLE_KEY", ""))
    }

    @Bean
    fun databaseAddress(env: Environment, settings: SignInSettings): DatabaseAddress {
        val url = env.getProperty("DATABASE_URL", "")
        if (settings.local) return DatabaseAddress(url, true)
        val address = runCatching { DatabaseAddress(url, false) }.getOrNull()
        val invalid = buildList {
            if (address == null) add("DATABASE_URL")
            if (!settings.url.matches(Regex("https://[a-z0-9-]+[.]supabase[.]co"))) add("SUPABASE_URL")
            if (!settings.key.matches(Regex("sb_publishable_[a-zA-Z0-9_-]{20,}"))) add("SUPABASE_PUBLISHABLE_KEY")
        }
        require(invalid.isEmpty()) { "Check these settings: ${invalid.joinToString()}." }
        return requireNotNull(address)
    }
}

/** Serves the API or, when the first argument is "seed", loads the sample data and stops. */
fun main(args: Array<String>) {
    val app = SpringApplicationBuilder(App::class.java)
    if (args.firstOrNull() == "seed") {
        // Before anything is opened: a mistyped option must not empty the database.
        seedUsage(args.drop(1))?.let {
            System.err.println(it)
            exitProcess(2)
        }
        app
            .web(WebApplicationType.NONE)
            .profiles("local", "seed")
            .properties("logging.level.root=warn")
            .run(*args)
            .close()
    } else if (args.firstOrNull() == "clear-samples") {
        require(args.size == 1) { "clear-samples takes no options." }
        app.web(WebApplicationType.NONE).profiles("clear-samples")
            .properties("logging.level.root=warn").run(*args).close()
    } else {
        app.run(*args)
    }
}
