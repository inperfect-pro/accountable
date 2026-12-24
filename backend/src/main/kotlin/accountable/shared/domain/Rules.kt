package accountable.shared.domain

import java.math.BigDecimal

// A rule says what is wrong with a value, in plain English, or null when nothing is.

const val REQUIRED = "This field is required."
const val NOT_AN_OPTION = "Choose one of the options."

/** The most characters in a text that an index holds. Postgres refuses to index one of about 2,700 bytes. */
private const val MAX_LENGTH = 255

fun blankProblem(text: String): String? = if (text.isBlank()) REQUIRED else null

fun lengthProblem(text: String): String? =
    if (text.length > MAX_LENGTH) "Must be $MAX_LENGTH characters or fewer." else null

fun limitProblem(
    number: BigDecimal,
    limits: LongRange,
    tooMuch: String = "Must be ${limits.last} or less.",
): String? =
    when {
        number < limits.first.toBigDecimal() -> "Must be ${limits.first} or more."
        number > limits.last.toBigDecimal() -> tooMuch
        else -> null
    }
