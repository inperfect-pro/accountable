package accountable.crm.domain

/** How far apart cards are placed, which leaves room to drop others between them. */
const val POSITION_STEP = 1024.0

/** Two cards closer than this have no room left between them. */
private const val MIN_GAP = 0.000001

/** The place at the top of a column, above the card that is there now. */
fun topPosition(highestCard: Double?): Double = if (highestCard == null) 0.0 else highestCard - POSITION_STEP

/** Where a card was dropped: between the card [above] and the card [below], if there are any. */
data class DropPoint(
    val above: Double?,
    val below: Double?,
) {
    /** False when the card above sits lower than the card below, which only a stale board shows. */
    val isInOrder get() = above == null || below == null || above <= below

    val isCrowded get() = above != null && below != null && below - above < MIN_GAP

    val position get() =
        when {
            above != null && below != null -> (above + below) / 2
            above != null -> above + POSITION_STEP
            else -> topPosition(below)
        }
}
