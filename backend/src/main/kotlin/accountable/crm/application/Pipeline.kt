package accountable.crm.application

import accountable.crm.domain.Deal
import accountable.crm.domain.DropPoint
import accountable.crm.domain.POSITION_STEP
import accountable.crm.domain.Stage
import accountable.shared.application.TimeSource
import accountable.shared.domain.Invalid
import accountable.shared.domain.Person
import accountable.shared.domain.WHOLE_FORM
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

/** Won and Lost show the deals closed this many days back. */
private const val CLOSED_DAYS = 30L

/** Where a card was dropped: the ids of the card above and the card below, if there are any. */
data class Drop(
    val stage: Stage,
    val beforeId: Long?,
    val afterId: Long?,
)

/** The board: card positions and moves. */
@Service
@Transactional
class Pipeline(
    private val deals: DealStore,
    private val dealChanges: Deals,
    private val time: TimeSource,
) {
    /** Every stage with its cards, top first. The browser works out the totals. */
    fun board(): Map<Stage, List<Deal>> {
        val cards = cards(Stage.entries).groupBy { it.stage }
        return Stage.entries.associateWith { cards[it].orEmpty() }
    }

    private fun cards(stages: List<Stage>): List<Deal> {
        val today = time.today()
        return deals.onBoard(stages, today.minusDays(CLOSED_DAYS), today)
    }

    fun move(
        person: Person,
        version: Long,
        id: Long,
        drop: Drop,
    ): Deal {
        deals.lockBoard()
        dealChanges.get(id).revision.changed(person, version)
        var point = dropPoint(id, drop)
        if (point.isCrowded) {
            renumber(drop.stage, id)
            point = dropPoint(id, drop)
        }
        return dealChanges.move(person, version, id, drop.stage, point.position)
    }

    /** The cards above and below must still be next to each other, or at the end of the column when there is only one. */
    private fun dropPoint(
        id: Long,
        drop: Drop,
    ): DropPoint {
        val others = cards(listOf(drop.stage)).filter { it.id != id }
        val place = others.indexOfFirst { it.id == drop.beforeId } + 1
        val above = others.getOrNull(place - 1)
        val below = others.getOrNull(place)
        if (above?.id != drop.beforeId || below?.id != drop.afterId) throw staleBoard()
        return DropPoint(above?.position, below?.position)
    }

    /** Spreads out the cards of a column, apart from the one that is moving. */
    private fun renumber(
        stage: Stage,
        movingId: Long,
    ) = (deals.column(stage) - movingId).forEachIndexed { number, id -> deals.place(id, number * POSITION_STEP) }

    private fun staleBoard() = Invalid(WHOLE_FORM, "The board has changed. Refresh the page and move the card again.")
}
