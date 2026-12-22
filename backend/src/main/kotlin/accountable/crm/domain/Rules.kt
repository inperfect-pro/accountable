package accountable.crm.domain

import accountable.shared.domain.NOT_AN_OPTION
import accountable.shared.domain.limitProblem

// What a field of a record may hold. As in the shared rules, null means that nothing is wrong.

private val VALUE_CENTS = 0..10_000_000_000_000
val PROBABILITY = 0..100

private val EMAIL = Regex("""(?U)[^\s@]+@[^\s@]+\.[^\s@]+""")

fun emailProblem(email: String): String? =
    if (EMAIL.matches(email)) null else "Enter an email address like name@company.com."

/** Said in dollars: the form asks for dollars, not cents. */
fun valueProblem(cents: Long): String? =
    limitProblem(cents.toBigDecimal(), VALUE_CENTS, tooMuch = "Enter an amount up to $100,000,000,000.")

fun probabilityProblem(probability: Int): String? =
    limitProblem(probability.toBigDecimal(), PROBABILITY.first.toLong()..PROBABILITY.last)

/** Only the app logs stage changes. */
fun loggedByHandProblem(type: ActivityType): String? = if (type in ActivityType.BY_HAND) null else NOT_AN_OPTION
