package accountable.crm

import accountable.ApiTest
import accountable.Reply
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import kotlin.test.assertEquals

class ActivitiesTest : ApiTest() {
    private fun texts(entries: Reply) = entries.json.values().map { it["description"].stringValue() }

    @ParameterizedTest
    @ValueSource(strings = ["note", "call", "email"])
    fun `log on a contact or a deal`(type: String) {
        val contact = createContact("name" to "Sam Okafor")
        val deal = createDeal("name" to "Staff scheduling")

        val onContact = createActivity("type" to type, "contact_id" to contact.id)
        val onDeal = createActivity("type" to type, "deal_id" to deal.id, "follow_up_date" to "2026-06-20")

        assertEquals(
            json(
                mapOf(
                    "id" to onContact.id,
                    "created_by" to person.email,
                    "updated_by" to person.email,
                    "version" to 1,
                    "type" to type,
                    "contact_id" to contact.id,
                    "deal_id" to null,
                    "record" to
                        mapOf(
                            "kind" to "contact",
                            "id" to contact.id,
                            "name" to "Sam Okafor",
                            "organization_name" to null,
                        ),
                    "description" to "Spoke on the phone.",
                    "happened_at" to "2026-06-15T12:00:00Z",
                    "follow_up_date" to null,
                    "done" to false,
                    "from_stage" to null,
                    "to_stage" to null,
                ),
            ),
            onContact.json,
        )
        assertEquals("deal", onDeal["record"]["kind"].stringValue())
        assertEquals("2026-06-20", onDeal["follow_up_date"].stringValue())
        assertEquals(false, onDeal["done"].booleanValue())
    }

    @Test
    fun `a time is stored and returned in UTC`() {
        val logged = createActivity("contact_id" to createContact().id, "happened_at" to "2026-06-14T09:30:00+02:00")

        assertEquals("2026-06-14T07:30:00Z", logged["happened_at"].stringValue())
    }

    @Test
    fun `exactly one of contact and deal is needed`() {
        val contact = createContact().id
        val deal = createDeal().id
        val refused = "form" to "Choose either a contact or a deal."

        assertErrors(post("activities", "type" to "note", "description" to "A"), refused)
        assertErrors(
            post("activities", "type" to "note", "description" to "A", "contact_id" to contact, "deal_id" to deal),
            refused,
        )
    }

    @Test
    fun `a description is required`() {
        assertErrors(
            post("activities", "type" to "note", "description" to " ", "contact_id" to createContact().id),
            "description" to "This field is required.",
        )
    }

    @Test
    fun `done needs a follow-up date`() {
        val contact = createContact().id
        val refused = "done" to "Only a follow-up can be marked done."

        assertErrors(
            post("activities", "type" to "note", "description" to "A", "contact_id" to contact, "done" to true),
            refused,
        )
        val logged = createActivity("contact_id" to contact)
        assertErrors(patch("activities/${logged.id}", "done" to true), refused)
    }

    @Test
    fun `everything wrong is listed at once, with the rules across fields`() {
        assertErrors(
            post("activities", "type" to "fax", "happened_at" to "later", "done" to true),
            "type" to "Choose one of the options.",
            "description" to "This field is required.",
            "happened_at" to "Enter a date and time.",
            "form" to "Choose either a contact or a deal.",
            "done" to "Only a follow-up can be marked done.",
        )
        // A rule across fields says nothing about a field that is already refused.
        assertErrors(
            post("activities", "type" to "note", "description" to "A", "deal_id" to "x", "done" to true, "follow_up_date" to "x"),
            "deal_id" to "Enter a whole number.",
            "follow_up_date" to "Enter a date.",
        )
        assertErrors(
            post("activities", "type" to "note", "description" to "A", "contact_id" to 998, "deal_id" to 999),
            "contact_id" to "That contact no longer exists.",
            "deal_id" to "That deal no longer exists.",
            "form" to "Choose either a contact or a deal.",
        )
    }

    @Test
    fun `edit and delete`() {
        val logged = createActivity("contact_id" to createContact().id, "follow_up_date" to "2026-06-20")
        val path = "activities/${logged.id}"

        val edited = patch(path, "type" to "call", "description" to "Rang back.", "done" to true)
        assertEquals("call", edited["type"].stringValue())
        assertEquals("Rang back.", edited["description"].stringValue())
        assertEquals(true, edited["done"].booleanValue())

        // Removing the follow-up date also removes "done".
        val cleared = patch(path, "follow_up_date" to null)
        assertEquals(json(null), cleared["follow_up_date"])
        assertEquals(false, cleared["done"].booleanValue())

        assertEquals(204, delete(path).status)
        assertEquals(404, delete(path).status)
    }

    @Test
    fun `a stage change can't be made, edited or deleted by hand`() {
        val deal = createDeal().id
        assertErrors(
            post("activities", "type" to "stage_change", "description" to "A", "deal_id" to deal),
            "type" to "Choose one of the options.",
        )

        patch("deals/$deal", "stage" to "won")
        val entry = get("deals/$deal/timeline").json.single()["id"]

        val refused = "form" to "Stage changes can't be edited or deleted."
        assertErrors(patch("activities/$entry", "description" to "B"), refused)
        assertErrors(delete("activities/$entry"), refused)
    }

    private inner class History {
        val organization = createOrganization("name" to "Harbor Logistics").id
        val priya = createContact("name" to "Priya Raman", "organization_id" to organization).id
        val renewal = createDeal("name" to "Renewal", "organization_id" to organization, "contact_id" to priya).id

        init {
            val stranger = createDeal("name" to "Elsewhere", "contact_id" to createContact().id).id
            log("contact_id" to priya, "on contact", "2026-06-10T09:00:00Z")
            log("deal_id" to renewal, "on deal", "2026-06-12T09:00:00Z")
            log("deal_id" to stranger, "unrelated", "2026-06-13T09:00:00Z")
            log("contact_id" to priya, "earliest", "2026-06-01T09:00:00Z")
        }

        private fun log(
            link: Pair<String, Long>,
            description: String,
            happenedAt: String,
        ) = createActivity(link, "description" to description, "happened_at" to happenedAt)
    }

    @Test
    fun `a contact's timeline includes the deals they lead, newest first`() {
        val history = History()

        val entries = get("contacts/${history.priya}/timeline")

        assertEquals(listOf("on deal", "on contact", "earliest"), texts(entries))
        assertEquals(
            json(
                mapOf(
                    "kind" to "deal",
                    "id" to history.renewal,
                    "name" to "Renewal",
                    "organization_name" to "Harbor Logistics",
                ),
            ),
            entries.json[0]["record"],
        )
        assertEquals("contact", entries.json[1]["record"]["kind"].stringValue())
        assertEquals("Harbor Logistics", entries.json[1]["record"]["organization_name"].stringValue())
    }

    @Test
    fun `a deal's timeline has only its own`() {
        assertEquals(listOf("on deal"), texts(get("deals/${History().renewal}/timeline")))
    }

    @Test
    fun `an organization's timeline covers its contacts and deals`() {
        val entries = get("organizations/${History().organization}/timeline")

        assertEquals(listOf("on deal", "on contact", "earliest"), texts(entries))
    }

    @Test
    fun `the timeline of a missing record is a 404`() {
        for (path in listOf("organizations", "contacts", "deals")) assertEquals(404, get("$path/999/timeline").status)
    }
}
