package accountable.crm

import accountable.ApiTest
import accountable.Reply
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import tools.jackson.databind.JsonNode
import java.time.LocalDate
import kotlin.test.assertEquals

/** A small data set with answers worked out by hand. Today is Jun 15, 2026. */
class DashboardTest : ApiTest() {
    private fun dashboard(): Reply {
        val reply = get("dashboard")
        assertEquals(200, reply.status, reply.text)
        return reply
    }

    private fun dollars(number: Long) = number * 100

    private fun deal(
        name: String,
        dollars: Long,
        stage: String = "new",
        closeDate: String = "2026-09-01",
    ) = createDeal("name" to name, "value_cents" to dollars(dollars), "stage" to stage, "close_date" to closeDate)

    private fun move(
        deal: Reply,
        vararg fields: Pair<String, Any>,
    ) = assertEquals(200, patch("deals/${deal.id}", *fields).status)

    private fun createDeals() {
        // Older than 12 months: left out of the funnel.
        clock.today = LocalDate.of(2025, 6, 14)
        deal("ancient", 999_000, "negotiation", "2026-12-01")
        clock.today = accountable.TODAY

        // Open
        deal("new", 1_000) // 5%
        deal("created qualified", 2_000, "qualified") // 20%
        move(deal("proposal", 4_000), "stage" to "proposal") // 40%
        val back = deal("moved back", 8_000)
        move(back, "stage" to "negotiation")
        move(back, "stage" to "qualified") // 20%, but reached Negotiation

        // Lost at Proposal, this month
        move(deal("lost at proposal", 16_000, "proposal"), "stage" to "lost", "close_date" to "2026-06-02")
        // Created already lost: it only ever counts at New.
        deal("created lost", 32_000, "lost", "2026-03-20")

        // Won
        deal("won on the 1st", 100, "won", "2026-06-01")
        deal("won on the 30th", 200, "won", "2026-06-30")
        deal("won May 31", 400, "won", "2026-05-31")
        deal("won May 1", 800, "won", "2026-05-01")
        deal("won last July", 1_600, "won", "2025-07-01")
        deal("won last June", 3_200, "won", "2025-06-30")
    }

    private fun stageTotals(
        stage: String,
        count: Int,
        value: Long,
        expected: Long,
    ) = mapOf("stage" to stage, "count" to count, "value_cents" to dollars(value), "expected_cents" to dollars(expected))

    @Test
    fun `open figures and stage bar`() {
        createDeals()

        val data = dashboard()

        // ancient 999,000@70% + new 1,000@5% + qualified 2,000@20% + proposal 4,000@40% + moved back 8,000@20%
        val expected = 699_300L + 50 + 400 + 1_600 + 1_600
        assertEquals(
            json(mapOf("count" to 5, "value_cents" to dollars(1_014_000), "expected_cents" to dollars(expected))),
            data["open"],
        )
        assertEquals(
            json(
                listOf(
                    stageTotals("new", 1, 1_000, 50),
                    stageTotals("qualified", 2, 10_000, 2_000),
                    stageTotals("proposal", 1, 4_000, 1_600),
                    stageTotals("negotiation", 1, 999_000, 699_300),
                ),
            ),
            data["stages"],
        )
    }

    @ParameterizedTest
    @CsvSource(
        // Jun 30 is still to come on Jun 15, so only Jun 1 counts this month.
        "2026-06-15,100,1200",
        "2026-06-01,100,1200",
        "2026-06-30,300,1200",
        "2026-07-01,0,300",
    )
    fun `revenue won this month and last`(
        today: LocalDate,
        thisMonth: Long,
        lastMonth: Long,
    ) {
        createDeals()
        clock.today = today

        val data = dashboard()

        assertEquals(dollars(thisMonth), data["won_this_month_cents"].longValue())
        assertEquals(dollars(lastMonth), data["won_last_month_cents"].longValue())
    }

    @Test
    fun `win rate over the last 90 days`() {
        createDeals()

        val data = dashboard()

        // 90 days back is Mar 17. Won: Jun 1, May 31, May 1. Lost: Jun 2, Mar 20. Jun 30 is still to come.
        assertEquals(3, data["won_90_days"].intValue())
        assertEquals(2, data["lost_90_days"].intValue())
        assertEquals(0.6, data["win_rate"].doubleValue())
    }

    @Test
    fun `win rate is null without closed deals`() {
        createDeal()

        assertEquals(json(null), dashboard()["win_rate"])
    }

    @Test
    fun `twelve months, with zeros for empty ones`() {
        createDeals()

        val months = dashboard()["months"].associateBy { it["month"].stringValue() }

        assertEquals(
            listOf("2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12") +
                listOf("2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"),
            months.keys.toList(),
        )

        fun figures(month: JsonNode?) = listOf("revenue_cents", "won", "lost").map { month?.get(it)?.longValue() }
        assertEquals(listOf(dollars(1_600), 1L, 0L), figures(months["2025-07"]))
        assertEquals(listOf(0L, 0L, 0L), figures(months["2025-08"]))
        assertEquals(listOf(0L, 0L, 1L), figures(months["2026-03"]))
        assertEquals(listOf(dollars(1_200), 2L, 0L), figures(months["2026-05"]))
        // The win on Jun 30 is still to come.
        assertEquals(listOf(dollars(100), 1L, 1L), figures(months["2026-06"]))
    }

    @Test
    fun `the funnel counts the furthest stage each recent deal reached`() {
        createDeals()

        val funnel = dashboard()["funnel"]

        val won = 100L + 200 + 400 + 800 + 1_600 + 3_200
        // New: every deal but the ancient one.
        val new = 1_000 + 2_000 + 4_000 + 8_000 + 16_000 + 32_000 + won
        val qualified = 2_000 + 4_000 + 8_000 + 16_000 + won
        val proposal = 4_000 + 8_000 + 16_000 + won
        val negotiation = 8_000 + won
        assertEquals(
            listOf(
                Triple("new", 12, dollars(new)),
                Triple("qualified", 10, dollars(qualified)),
                Triple("proposal", 9, dollars(proposal)),
                Triple("negotiation", 7, dollars(negotiation)),
                Triple("won", 6, dollars(won)),
            ),
            funnel.values().map { Triple(it["stage"].stringValue(), it["count"].intValue(), it["value_cents"].longValue()) },
        )
        assertEquals(json(null), funnel[0]["share"])
        assertEquals(qualified.toDouble() / new, funnel[1]["share"].doubleValue(), 1e-9)
        assertEquals(won.toDouble() / negotiation, funnel[4]["share"].doubleValue(), 1e-9)
    }

    @Test
    fun `an empty database has an empty funnel`() {
        val funnel = dashboard()["funnel"]

        assertEquals(List(5) { 0L }, funnel.values().map { it["value_cents"].longValue() })
        assertEquals(List(5) { json(null) }, funnel.values().map { it["share"] })
    }

    @Test
    fun `follow-ups are grouped by day, without done ones`() {
        val contact = "contact_id" to createContact().id
        listOf(
            "yesterday" to "2026-06-14",
            "today" to "2026-06-15",
            "tomorrow" to "2026-06-16",
            "day 7" to "2026-06-22",
            "day 8" to "2026-06-23",
        ).forEach { (name, day) -> createActivity(contact, "description" to name, "follow_up_date" to day) }
        createActivity(contact, "description" to "done", "follow_up_date" to "2026-06-14", "done" to true)
        createActivity(contact, "description" to "no follow-up")

        val groups = dashboard()["follow_ups"]

        assertEquals(
            mapOf(
                "overdue" to listOf("yesterday"),
                "today" to listOf("today"),
                "next_7_days" to listOf("tomorrow", "day 7"),
            ),
            groups.properties().associate { (name, entries) -> name to entries.values().map { it["description"].stringValue() } },
        )
    }

    @Test
    fun `recent activity is the latest 20`() {
        val contact = "contact_id" to createContact().id
        for (day in 1..22) {
            val happenedAt = "2026-05-${day.toString().padStart(2, '0')}T09:00:00Z"
            createActivity(contact, "description" to "day $day", "happened_at" to happenedAt)
        }

        val recent = dashboard()["recent"].values().map { it["description"].stringValue() }

        assertEquals((22 downTo 3).map { "day $it" }, recent)
    }
}
