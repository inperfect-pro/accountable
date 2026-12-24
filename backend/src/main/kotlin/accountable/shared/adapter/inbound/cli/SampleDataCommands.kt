package accountable.shared.adapter.inbound.cli

import accountable.shared.application.SampleDataReset
import org.springframework.beans.factory.SmartInitializingSingleton
import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.context.annotation.Profile
import org.springframework.stereotype.Component

private const val LARGE = "large"

/** What to tell someone who gives the seed command [options] it doesn't have, or null when they are fine. */
fun seedUsage(options: List<String>): String? {
    val unknown = options - "--$LARGE"
    return if (unknown.isEmpty()) null else "Unknown: ${unknown.joinToString(" ")}. The only option is --$LARGE."
}

/** Prepares the database when the app starts, before it answers any request. */
@Component
@Profile("!seed & !clear-samples")
class PrepareOnStart(
    private val sampleData: SampleDataReset,
) : SmartInitializingSingleton {
    override fun afterSingletonsInstantiated() = sampleData.prepare()
}

/** Empties the database and loads the sample data: seed [--large] */
@Component
@Profile("local & seed")
class SeedCommand(
    private val sampleData: SampleDataReset,
) : ApplicationRunner {
    override fun run(args: ApplicationArguments) {
        val counts = sampleData.reset(large = args.containsOption(LARGE))

        println("Loaded " + counts.entries.joinToString { (table, rows) -> "$rows $table" })
        println("Database: ${sampleData.address}")
    }
}

@Component
@Profile("clear-samples & !local")
class ClearSamplesCommand(private val sampleData: SampleDataReset) : ApplicationRunner {
    override fun run(args: ApplicationArguments) = confirm { readlnOrNull() }

    fun confirm(answer: () -> String?) {
        val selection = sampleData.preview()
        if (selection.all { it.remove.isEmpty() }) {
            println("There are no samples to clear.")
            return
        }
        selection.forEach { println("${it.table}: delete ${it.remove.size}, keep ${it.keep}") }
        println("This cannot be undone. Type yes to clear these samples.")
        when {
            answer() != "yes" -> println("Nothing deleted.")
            sampleData.clear(selection) -> println("Samples cleared.")
            else -> println("The records changed. Nothing deleted. Run the command again.")
        }
    }
}
