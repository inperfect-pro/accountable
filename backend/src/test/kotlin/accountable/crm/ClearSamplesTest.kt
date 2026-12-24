package accountable.crm

import accountable.ApiTest
import accountable.crm.application.Activities
import accountable.crm.application.ActivityFields
import accountable.crm.application.OrganizationFields
import accountable.crm.application.Organizations
import accountable.crm.domain.ActivityType
import accountable.shared.adapter.inbound.cli.ClearSamplesCommand
import accountable.shared.application.Field.Given
import accountable.shared.application.People
import accountable.shared.application.SampleDataReset
import accountable.shared.domain.Person
import accountable.shared.domain.Problems
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ClearSamplesTest : ApiTest() {
    @Autowired
    private lateinit var samples: SampleDataReset

    @Test
    fun `only yes clears samples and a restart leaves them gone`() {
        val path = "organizations/${createOrganization().id}"
        val command = ClearSamplesCommand(samples)
        for (answer in listOf(null, "no", "YES", "yes ", "")) {
            command.confirm { answer }
            assertEquals(200, get(path).status)
        }
        command.confirm { "yes" }
        samples.prepare()
        assertEquals(404, get(path).status)
        command.confirm { error("Nothing left to clear") }
    }

    @Test
    fun `a concurrent edit cancels the entire cleanup`() {
        val path = "contacts/${createContact().id}"
        createContact()
        ClearSamplesCommand(samples).confirm {
            patch(path, "name" to "New")
            "yes"
        }
        assertEquals(2, names("contacts").size)
    }

    @Test
    fun `keep real edits, all ancestors and their activities`(
        @Autowired people: People,
        @Autowired activities: Activities,
        @Autowired organizations: Organizations,
    ) {
        val real = people.signedIn(Person(UUID.randomUUID(), "owner@example.com"))
        val org = createOrganization()
        val contact = createContact("organization_id" to org.id)
        val deal = createDeal("contact_id" to contact.id)
        createActivity("contact_id" to contact.id)
        createActivity("deal_id" to deal.id)
        val changed = createOrganization()
        organizations.update(real, 1, changed.id, OrganizationFields(name = Given("Keep")), Problems())
        activities.create(real, ActivityFields(type = Given(ActivityType.CALL), dealId = Given(deal.id), description = Given("Real")))
        val discarded = createDeal()
        createActivity("deal_id" to discarded.id)
        assertTrue(samples.clear(samples.preview()))
        assertEquals(404, get("deals/${discarded.id}").status)
        assertEquals(2, get("deals/${deal.id}/timeline").json.size())
        assertEquals(2, names("organizations").size)
        assertEquals(3L, inTransaction { storage.counts().getValue("activities") })
        assertEquals(200, get("contacts/${contact.id}").status)
    }
}
