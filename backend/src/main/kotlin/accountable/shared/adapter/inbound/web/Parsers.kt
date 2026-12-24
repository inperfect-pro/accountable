package accountable.shared.adapter.inbound.web

import accountable.shared.domain.NOT_AN_OPTION
import accountable.shared.domain.limitProblem
import tools.jackson.databind.JsonNode
import java.math.BigDecimal
import java.time.DateTimeException
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

private const val WHOLE_NUMBER = "Enter a whole number."

/** Enough for any amount, and short enough to read at once. */
private const val MAX_DIGITS = 40

/** The years that are written with four digits, so that dates stored as text sort in time order. */
private val YEARS = 1..9999

/** Why a value can't be used, in plain English. */
class Refusal(
    val reason: String,
) : RuntimeException(reason)

/** Turns a value that isn't null into a [T], or into null when it is blank. Throws a [Refusal] if it can't. */
class Parser<T : Any>(
    /** What to say when the value can't be null. Null for the usual message. */
    val ifNull: String? = null,
    val read: (JsonNode) -> T?,
)

val anyText = Parser { node ->
    if (!node.isString) throw Refusal("Enter text.")
    // The one character that Postgres can't hold in a text.
    if ('\u0000' in node.stringValue()) throw Refusal("This has a character that can't be used.")
    node.stringValue()
}

/** Text without the spaces around it. Blank text counts as none. */
val text = Parser { node -> anyText.read(node)?.trim()?.ifEmpty { null } }

/**
 * A whole number of any size, for a field that has its limits in the domain. One that is too long to hold
 * becomes the nearest that isn't, which is still far outside those limits.
 */
val anyWhole = Parser { wholeNumber(it).coerceIn(Long.MIN_VALUE.toBigDecimal(), Long.MAX_VALUE.toBigDecimal()).toLong() }

fun whole(
    min: Long,
    max: Long,
) = Parser { node ->
    val number = wholeNumber(node)
    limitProblem(number, min..max)?.let { throw Refusal(it) }
    number.longValueExact()
}

val anyId = whole(Long.MIN_VALUE, Long.MAX_VALUE)

val yesNo =
    Parser { node ->
        when {
            node.isBoolean -> node.booleanValue()
            node.isString && node.stringValue() == "true" -> true
            node.isString && node.stringValue() == "false" -> false
            else -> throw Refusal("Choose yes or no.")
        }
    }

val date =
    Parser { node ->
        parsed(node, "Enter a date.") { LocalDate.parse(it) }.also { if (it.year !in YEARS) throw Refusal("Enter a date.") }
    }

/** A moment. Without a time zone, it is in UTC. */
val moment =
    Parser { node ->
        val refusal = "Enter a date and time."
        parsed(node, refusal) { written ->
            val time =
                DateTimeFormatter.ISO_DATE_TIME.parseBest(
                    written.replaceFirst(' ', 'T'),
                    OffsetDateTime::from,
                    LocalDateTime::from,
                )
            if (time is OffsetDateTime) time.toInstant() else (time as LocalDateTime).toInstant(ZoneOffset.UTC)
        }.also { if (it.atOffset(ZoneOffset.UTC).year !in YEARS) throw Refusal(refusal) }
    }

fun <T : Any> oneOf(
    options: Map<String, T>,
    refusal: String = NOT_AN_OPTION,
) = Parser(ifNull = refusal) { node ->
    (if (node.isString) options[node.stringValue()] else null) ?: throw Refusal(refusal)
}

private fun wholeNumber(node: JsonNode): BigDecimal =
    node.numberOrNull()?.shortened()?.takeIf { it.scale() <= 0 } ?: throw Refusal(WHOLE_NUMBER)

private fun JsonNode.numberOrNull(): BigDecimal? =
    when {
        isIntegralNumber -> decimalValue()
        isNumber && doubleValue().isFinite() -> decimalValue()
        isString && stringValue().length <= MAX_DIGITS -> stringValue().trim().toBigDecimalOrNull()
        else -> null
    }

/** Without zeros at the end. Null when the exponent is too large to do that. */
private fun BigDecimal.shortened(): BigDecimal? =
    try {
        stripTrailingZeros()
    } catch (_: ArithmeticException) {
        null
    }

private fun <T : Any> parsed(
    node: JsonNode,
    refusal: String,
    parse: (String) -> T,
): T =
    try {
        if (node.isString) parse(node.stringValue().trim()) else throw Refusal(refusal)
    } catch (_: DateTimeException) {
        throw Refusal(refusal)
    }
