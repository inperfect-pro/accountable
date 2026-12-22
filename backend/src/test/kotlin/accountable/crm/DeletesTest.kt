package accountable.crm

import accountable.ApiTest
import accountable.Reply
import org.junit.jupiter.api.Test
import kotlin.test.assertEquals

/** These also prove that foreign keys are switched on. */
class DeletesTest : ApiTest() {
    private fun activityCount() = inTransaction { storage.counts() }["activities"]

    private fun assertImpact(
        path: String,
        record: Reply,
        vararg expected: Pair<String, Int>,
    ) = assertEquals(json(expected.toMap()), get("$path/${record.id}/delete-impact").json)

    @Test
    fun `deleting an organization unlinks its contacts and deals`() {
        val organization = createOrganization()
        val contact = createContact("organization_id" to organization.id)
        createContact("organization_id" to organization.id)
        val deal = createDeal("organization_id" to organization.id)

        assertImpact("organizations", organization, "contacts" to 2, "deals" to 1)
        delete("organizations/${organization.id}")

        assertEquals(json(null), get("contacts/${contact.id}")["organization_id"])
        assertEquals(json(null), get("deals/${deal.id}")["organization_id"])
    }

    @Test
    fun `deleting a contact unlinks their deals and deletes their activities`() {
        val contact = createContact()
        val deal = createDeal("contact_id" to contact.id)
        createActivity("contact_id" to contact.id)
        createActivity("contact_id" to contact.id)
        createActivity("deal_id" to deal.id)

        assertImpact("contacts", contact, "deals" to 1, "activities" to 2)
        delete("contacts/${contact.id}")

        assertEquals(json(null), get("deals/${deal.id}")["contact_id"])
        assertEquals(1, activityCount()) // the deal keeps its own
    }

    @Test
    fun `deleting a deal deletes its activities`() {
        val deal = createDeal()
        createActivity("deal_id" to deal.id)
        patch("deals/${deal.id}", "stage" to "won")

        assertImpact("deals", deal, "activities" to 2)
        delete("deals/${deal.id}")

        assertEquals(0, activityCount())
    }

    @Test
    fun `the delete impact of a missing record is a 404`() {
        for (path in listOf("organizations", "contacts", "deals")) {
            assertEquals(404, get("$path/999/delete-impact").status)
        }
    }
}
