package accountable.crm

import accountable.ApiTest
import accountable.Reply
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import kotlin.test.assertEquals

class DealsTest : ApiTest() {
    private fun change(
        deal: Reply,
        vararg fields: Pair<String, Any?>,
    ): Reply {
        val reply = patch("deals/${deal.id}", *fields)
        assertEquals(200, reply.status, reply.text)
        return reply
    }

    private fun probability(deal: Reply) = deal["probability"].intValue()

    private fun closeDate(deal: Reply) = deal["close_date"].stringValue()

    private fun position(deal: Reply) = deal["position"].doubleValue()

    /** Each stage change logged on a deal, oldest first. */
    private fun stageChanges(deal: Reply) =
        get("deals/${deal.id}/timeline").json.reversed().map { entry ->
            listOf("type", "from_stage", "to_stage", "description").map { entry[it].stringValue() }
        }

    @Test
    fun `create, read, update and delete`() {
        val created =
            createDeal(
                "name" to "Expansion",
                "organization_id" to createOrganization("name" to "Atlas Dental").id,
                "contact_id" to createContact("name" to "Priya Raman").id,
                "value_cents" to 72_000_50,
                "close_date" to "2027-01-15",
            )

        assertEquals(created.json, get("deals/${created.id}").json)
        assertEquals("Atlas Dental", created["organization_name"].stringValue())
        assertEquals("Priya Raman", created["contact_name"].stringValue())
        assertEquals("new", created["stage"].stringValue())
        assertEquals(5, probability(created))
        assertEquals("2027-01-15", closeDate(created))
        assertEquals(3_600_03, created["expected_cents"].intValue()) // 5% of $72,000.50, rounded to the cent

        assertEquals("Expansion to 4 sites", change(created, "name" to "Expansion to 4 sites")["name"].stringValue())
        assertEquals(204, delete("deals/${created.id}").status)
        assertEquals(404, get("deals/${created.id}").status)
        assertEquals(404, delete("deals/${created.id}").status)
    }

    @Test
    fun `filter by organization and contact`() {
        val organization = createOrganization().id
        val contact = createContact().id
        createDeal("name" to "A", "organization_id" to organization)
        createDeal("name" to "B", "contact_id" to contact)

        assertEquals(listOf("A"), names("deals", "organization_id" to organization))
        assertEquals(listOf("B"), names("deals", "contact_id" to contact))
    }

    @ParameterizedTest
    @CsvSource("new,5", "qualified,20", "proposal,40", "negotiation,70", "won,100", "lost,0")
    fun `a new deal takes its stage's probability`(
        stage: String,
        expected: Int,
    ) {
        assertEquals(expected, probability(createDeal("stage" to stage)))
        assertEquals(expected, probability(createDeal("stage" to stage, "probability" to null)))
    }

    @Test
    fun `a new deal goes to the top of its column`() {
        val first = createDeal()
        val second = createDeal()
        val elsewhere = createDeal("stage" to "proposal")

        assertEquals(position(first) - 1024, position(second))
        assertEquals(0.0, position(elsewhere))
    }

    @Test
    fun `a probability typed by hand is kept`() {
        val deal = createDeal("probability" to 33)
        assertEquals(33, probability(deal))

        assertEquals(33, probability(change(deal, "name" to "Renamed")))
        assertEquals(33, probability(change(deal, "stage" to "new"))) // same stage, so no reset
    }

    @Test
    fun `a stage change resets the probability unless the request sets one`() {
        val deal = createDeal("probability" to 33)

        assertEquals(20, probability(change(deal, "stage" to "qualified")))
        assertEquals(55, probability(change(deal, "stage" to "proposal", "probability" to 55)))
    }

    @ParameterizedTest
    @ValueSource(strings = ["won", "lost"])
    fun `closing sets today's close date unless the request sets one`(stage: String) {
        assertEquals("2026-06-15", closeDate(change(createDeal(), "stage" to stage)))
        assertEquals("2026-06-01", closeDate(change(createDeal(), "stage" to stage, "close_date" to "2026-06-01")))
    }

    @Test
    fun `reopening keeps the close date`() {
        val deal = createDeal()
        change(deal, "stage" to "won")

        assertEquals("2026-06-15", closeDate(change(deal, "stage" to "negotiation")))
    }

    @Test
    fun `every stage change is logged once`() {
        val deal = createDeal()
        assertEquals(emptyList(), stageChanges(deal))

        change(deal, "stage" to "proposal")
        change(deal, "name" to "No move")
        change(deal, "stage" to "negotiation")

        assertEquals(
            listOf(
                listOf("stage_change", "new", "proposal", "Moved from New to Proposal"),
                listOf("stage_change", "proposal", "negotiation", "Moved from Proposal to Negotiation"),
            ),
            stageChanges(deal),
        )
    }

    @Test
    fun `a stage change outside the board goes to the top of the new column`() {
        val top = createDeal("stage" to "qualified")

        assertEquals(position(top) - 1024, position(change(createDeal(), "stage" to "qualified")))
    }

    @ParameterizedTest
    @CsvSource(
        "value_cents,-5,Must be 0 or more.",
        "probability,101,Must be 100 or less.",
        "probability,-1,Must be 0 or more.",
        "probability,,This field is required.",
        "close_date,soon,Enter a date.",
        "stage,maybe,Choose one of the options.",
        "stage,,Choose one of the options.",
    )
    fun `bad values return field messages`(
        field: String,
        value: String?,
        message: String,
    ) {
        assertErrors(patch("deals/${createDeal().id}", field to value), field to message)
    }

    @Test
    fun `every record that is gone is listed, together with the other problems`() {
        assertErrors(
            post("deals", "name" to "A", "value_cents" to 1.5, "organization_id" to 998, "contact_id" to 999),
            "value_cents" to "Enter a whole number.",
            "close_date" to "This field is required.",
            "organization_id" to "That organization no longer exists.",
            "contact_id" to "That contact no longer exists.",
        )
    }

    @Test
    fun `nothing is saved when anything is wrong`() {
        val deal = createDeal("name" to "Before")

        val reply = patch("deals/${deal.id}", "name" to "After", "stage" to "won", "contact_id" to 999)

        assertErrors(reply, "contact_id" to "That contact no longer exists.")
        assertEquals(deal.json, get("deals/${deal.id}").json)
        assertEquals(emptyList(), stageChanges(deal))
    }
}
