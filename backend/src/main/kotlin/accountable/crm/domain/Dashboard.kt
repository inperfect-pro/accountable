package accountable.crm.domain

import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId

private const val MONTHS = 12
private const val WIN_RATE_DAYS = 90L

/** How far ahead the dashboard shows follow-ups. */
const val FOLLOW_UP_DAYS = 7L

private val FUNNEL_STAGES = Stage.OPEN + Stage.WON

data class Totals(
    val count: Int,
    val valueCents: Long,
    val expectedCents: Long,
)

data class MonthFigures(
    val month: YearMonth,
    val revenueCents: Long,
    val won: Int,
    val lost: Int,
)

data class FunnelBand(
    val stage: Stage,
    val count: Int,
    val valueCents: Long,
    /** This stage's value as a part of the value at the stage before it. */
    val share: Double?,
)

data class FollowUps(
    val overdue: List<Activity>,
    val today: List<Activity>,
    val next7Days: List<Activity>,
)

data class StageChange(
    val dealId: Long,
    val from: Stage,
    val to: Stage,
)

/** The figures of all deals on a day. */
class SalesFigures(
    deals: List<Deal>,
    stageChanges: List<StageChange>,
    today: LocalDate,
    zone: ZoneId,
) {
    private val openDeals = deals.filter { it.stage.isOpen }

    // A close date still to come isn't counted yet, as on the board's Won and Lost columns.
    private val closed = deals.filter { !it.stage.isOpen && it.closeDate <= today }
    private val lately = closed.filter { it.closeDate >= today.minusDays(WIN_RATE_DAYS) }

    val open = totals(openDeals)
    val stages = Stage.OPEN.associateWith { stage -> totals(openDeals.filter { it.stage == stage }) }
    val won90Days = lately.count { it.stage == Stage.WON }
    val lost90Days = lately.size - won90Days
    val winRate = if (lately.isEmpty()) null else won90Days.toDouble() / lately.size

    /** The last 12 months, this one last. */
    val months = byMonth(closed, YearMonth.from(today))
    val wonThisMonthCents = months[MONTHS - 1].revenueCents
    val wonLastMonthCents = months[MONTHS - 2].revenueCents

    /** The value of the last year's new deals at each stage they have ever reached. */
    val funnel =
        funnel(deals.filter { it.createdAt.atZone(zone).toLocalDate() >= today.minusYears(1) }, stageChanges)
}

private fun totals(deals: List<Deal>) = Totals(deals.size, deals.sumOf { it.valueCents }, deals.sumOf { it.expectedCents })

private fun byMonth(
    closed: List<Deal>,
    last: YearMonth,
): List<MonthFigures> {
    val byMonth = closed.groupBy { YearMonth.from(it.closeDate) }
    return List(MONTHS) { last.minusMonths(MONTHS - 1L - it) }.map { month ->
        val (won, lost) = byMonth[month].orEmpty().partition { it.stage == Stage.WON }
        MonthFigures(month, won.sumOf { it.valueCents }, won.size, lost.size)
    }
}

/** How far along the funnel a stage is. Lost says nothing about how far a deal got. */
private fun rank(stage: Stage) = FUNNEL_STAGES.indexOf(stage).coerceAtLeast(0)

private fun funnel(
    deals: List<Deal>,
    stageChanges: List<StageChange>,
): List<FunnelBand> {
    val changes = stageChanges.groupBy { it.dealId }
    val furthest =
        deals.associateWith { deal ->
            val passed = changes[deal.id].orEmpty().flatMap { listOf(it.from, it.to) }
            (passed + deal.stage).maxOf(::rank)
        }
    var previous = 0L
    return FUNNEL_STAGES.mapIndexed { number, stage ->
        val there = deals.filter { furthest.getValue(it) >= number }
        val value = there.sumOf { it.valueCents }
        val share = if (previous == 0L) null else value.toDouble() / previous
        previous = value
        FunnelBand(stage, there.size, value, share)
    }
}

/** Groups follow-ups that are due by [today] and the days after it. */
fun groupFollowUps(
    activities: List<Activity>,
    today: LocalDate,
): FollowUps {
    fun due(on: (LocalDate) -> Boolean) = activities.filter { it.followUpDate?.let(on) == true }
    return FollowUps(overdue = due { it < today }, today = due { it == today }, next7Days = due { it > today })
}
