package accountable

import accountable.shared.adapter.inbound.cli.seedUsage
import org.springframework.boot.WebApplicationType
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.context.annotation.Bean
import java.time.Clock
import kotlin.system.exitProcess

@SpringBootApplication
class App {
    @Bean
    fun clock(): Clock = Clock.systemDefaultZone()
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
            .profiles("seed")
            .properties("logging.level.root=warn")
            .run(*args)
            .close()
    } else {
        app.run(*args)
    }
}
