package accountable.crm.application

import accountable.crm.domain.Activity
import accountable.crm.domain.FOLLOW_UP_DAYS
import accountable.crm.domain.FollowUps
import accountable.crm.domain.SalesFigures
import accountable.crm.domain.groupFollowUps
import accountable.shared.application.TimeSource
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

private const val RECENT = 20

/** Every dashboard figure. */
class Dashboard(
    val sales: SalesFigures,
    val followUps: FollowUps,
    val recent: List<Activity>,
)

@Service
class DashboardFigures(
    private val deals: DealStore,
    private val activities: ActivityStore,
    private val time: TimeSource,
) {
    @Transactional
    fun today(): Dashboard {
        val today = time.today()
        return Dashboard(
            SalesFigures(deals.all(), activities.stageChanges(), today, time.zone),
            groupFollowUps(activities.followUpsTo(today.plusDays(FOLLOW_UP_DAYS)), today),
            activities.latest(RECENT),
        )
    }
}
