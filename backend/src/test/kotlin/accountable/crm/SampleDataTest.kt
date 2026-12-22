package accountable.crm

import accountable.ApiTest
import accountable.TODAY
import accountable.crm.application.ActivityStore
import accountable.crm.application.DealStore
import accountable.crm.domain.Activity
import accountable.crm.domain.ActivityType
import accountable.crm.domain.Deal
import accountable.crm.domain.Stage
import accountable.shared.application.SampleDataReset
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SampleDataTest : ApiTest() {
    @Autowired
    private lateinit var sampleData: SampleDataReset

    @Autowired
    private lateinit var dealStore: DealStore

    @Autowired
    private lateinit var activityStore: ActivityStore

    private fun deals() = inTransaction { dealStore.all() }

    /** Newest first. */
    private fun activities() = inTransaction { activityStore.latest(Int.MAX_VALUE) }

    private fun total(
        path: String,
        vararg params: Pair<String, Any>,
    ) = get(path, *params)["total"].intValue()

    @Test
    fun `the sample counts`() {
        val counts = sampleData.reset(large = false)

        assertEquals(mapOf("organizations" to 17L, "contacts" to 45L, "deals" to 40L, "activities" to 121L), counts)
        val industries = get("organizations")["items"].values().map { it["industry"].stringValue() }
        assertTrue(industries.toSet().size >= 6)
        assertEquals(
            listOf(20, 12, 13),
            listOf("lead", "qualified", "customer").map { total("contacts", "status" to it) },
        )
    }

    @Test
    fun `the mix of deals and follow-ups`() {
        sampleData.reset(large = false)

        val byStage = deals().groupBy { it.stage }
        assertEquals(Stage.entries.toSet(), byStage.keys)
        assertEquals(14, byStage[Stage.WON]?.size)
        assertEquals(8, byStage[Stage.LOST]?.size)
        val open = deals().filter { it.stage.isOpen }
        assertEquals(4, open.count { it.closeDate < TODAY })
        assertTrue(open.count { it.closeDate > TODAY.plusDays(60) } >= 3)
        for (stage in listOf(Stage.WON, Stage.LOST)) {
            val closed = byStage[stage].orEmpty().map { it.closeDate }
            assertTrue(closed.any { it in TODAY.minusDays(30)..TODAY }, stage.key)
            assertTrue(closed.all { it in TODAY.minusDays(365)..TODAY }, stage.key)
        }
        assertTrue(deals().all { it.valueCents in 200_000..12_000_000 })

        val due = activities().filterNot { it.done }.mapNotNull { it.followUpDate }
        assertEquals(4, due.count { it < TODAY })
        assertEquals(6, due.count { it in TODAY..TODAY.plusDays(7) })
    }

    private fun assertLeadsToItsStage(
        deal: Deal,
        history: List<Activity>,
    ) {
        assertEquals(deal.stage, history.last().toStage, deal.name)
        history.zipWithNext { first, second -> assertEquals(first.toStage, second.fromStage, deal.name) }
        assertTrue(history.all { it.happenedAt in deal.createdAt..clock.instant() }, deal.name)
        if (!deal.stage.isOpen) {
            val closedOn =
                history
                    .last()
                    .happenedAt
                    .atZone(clock.zone)
                    .toLocalDate()
            assertEquals(deal.closeDate, closedOn, deal.name)
        }
    }

    @Test
    fun `every deal past New has a history that leads to its stage`() {
        sampleData.reset(large = false)
        val changes = activities().reversed().filter { it.type == ActivityType.STAGE_CHANGE }.groupBy { it.dealId }

        val (new, moved) = deals().partition { it.stage == Stage.NEW }

        assertTrue(new.none { it.id in changes })
        for (deal in moved) assertLeadsToItsStage(deal, changes.getValue(deal.id))
        assertTrue(changes.values.count { it.first().fromStage != Stage.NEW } >= 3)
        val lostFrom = moved.filter { it.stage == Stage.LOST }.map { changes.getValue(it.id).last().fromStage }
        assertContains(lostFrom, Stage.PROPOSAL)
        assertContains(lostFrom, Stage.NEGOTIATION)
        assertTrue(activities().all { it.happenedAt <= clock.instant() })
    }

    @Test
    fun `a reset empties the database first, and ids start at 1 again`() {
        val first = sampleData.reset(large = false)
        createOrganization("name" to "Extra")

        assertEquals(first, sampleData.reset(large = false))
        assertEquals(emptyList(), names("organizations", "q" to "Extra"))
        assertEquals("Harbor Logistics", get("organizations/1")["name"].stringValue())
    }

    @Test
    fun `the large data set has its counts and is the same every time`() {
        val counts = sampleData.reset(large = true)
        assertEquals(
            mapOf("organizations" to 1_000L, "contacts" to 5_000L, "deals" to 2_000L, "activities" to 20_000L),
            counts,
        )

        fun snapshot() = listOf("organizations", "contacts", "deals").map { get(it).json } to activities()
        val first = snapshot()
        val byStage = deals().groupBy { it.stage }
        assertEquals(List(4) { 200 }, Stage.OPEN.map { byStage[it]?.size })
        assertEquals(60, deals().count { !it.stage.isOpen && it.closeDate >= TODAY.minusDays(30) })
        val due = activities().mapNotNull { it.followUpDate }
        assertEquals(300, due.size)
        assertTrue(due.any { it < TODAY })
        assertTrue(activities().all { it.happenedAt <= clock.instant() })

        sampleData.reset(large = true)

        assertEquals(first, snapshot())
    }
}
