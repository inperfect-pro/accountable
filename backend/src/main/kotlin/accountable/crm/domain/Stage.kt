package accountable.crm.domain

/** The stages of a deal in the order of the pipeline, each with its usual probability of being won. */
enum class Stage(
    val probability: Int,
) {
    NEW(5),
    QUALIFIED(20),
    PROPOSAL(40),
    NEGOTIATION(70),
    WON(100),
    LOST(0),
    ;

    val key = name.lowercase()
    val label = key.replaceFirstChar(Char::uppercase)
    val isOpen get() = this != WON && this != LOST

    companion object {
        val OPEN = entries.filter { it.isOpen }
    }
}
