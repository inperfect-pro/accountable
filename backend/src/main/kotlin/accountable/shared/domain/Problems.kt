package accountable.shared.domain

/** Where a problem goes when no single field is at fault. */
const val WHOLE_FORM = "form"

/** Everything wrong with a request, with at most one message for each field. */
class Problems {
    private val messages = linkedMapOf<String, String>()

    fun add(
        field: String,
        message: String,
    ) {
        messages.putIfAbsent(field, message)
    }

    val isEmpty get() = messages.isEmpty()

    fun throwIfAny() {
        if (messages.isNotEmpty()) throw Invalid(messages.toMap())
    }
}

/** A request that breaks one or more rules, with a message for each field. */
class Invalid(
    val errors: Map<String, String>,
) : RuntimeException(errors.toString()) {
    constructor(field: String, message: String) : this(mapOf(field to message))
}

class NotFound(
    kind: String,
) : RuntimeException("This $kind no longer exists.")

class Stale : RuntimeException(
    "This record has changed since you opened it. Load the latest version, then make your change again.",
)
