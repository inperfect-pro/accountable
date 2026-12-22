package accountable.shared.domain

import java.math.BigDecimal

// A rule says what is wrong with a value, in plain English, or null when nothing is.

const val REQUIRED = "This field is required."
const val NOT_AN_OPTION = "Choose one of the options."

fun blankProblem(text: String): String? = if (text.isBlank()) REQUIRED else null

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
