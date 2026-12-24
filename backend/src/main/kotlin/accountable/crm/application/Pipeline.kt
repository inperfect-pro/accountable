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
        val today = time.today()
        val cards = deals.onBoard(today.minusDays(CLOSED_DAYS), today).groupBy { it.stage }
        return Stage.entries.associateWith { cards[it].orEmpty() }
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

    private fun dropPoint(
        id: Long,
        drop: Drop,
    ): DropPoint {
        fun neighbour(neighbourId: Long?): Double? {
            if (neighbourId == null) return null
            val card = deals.find(neighbourId)
            if (card == null || card.stage != drop.stage || card.id == id) throw staleBoard()
            return card.position
        }
        val point = DropPoint(neighbour(drop.beforeId), neighbour(drop.afterId))
        if (!point.isInOrder) throw staleBoard()
        return point
    }

    /** Spreads out the cards of a column, apart from the one that is moving. */
    private fun renumber(
        stage: Stage,
        movingId: Long,
    ) = (deals.column(stage) - movingId).forEachIndexed { number, id -> deals.place(id, number * POSITION_STEP) }

    private fun staleBoard() = Invalid(WHOLE_FORM, "The board has changed. Refresh the page and move the card again.")
}
