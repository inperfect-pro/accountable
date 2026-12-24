package accountable.crm

import accountable.ApiTest
import accountable.crm.application.teammate
import org.junit.jupiter.api.Test
import kotlin.test.assertEquals

class AuthorsTest : ApiTest() {
    @Test
    fun `only the token supplies the creator and editor on all records`() {
        val fake = arrayOf("created_by" to "other@example.com", "updated_by" to "other@example.com")
        val organization = createOrganization(*fake)
        val contact = createContact(*fake)
        val deal = createDeal(*fake)
        val activity = createActivity(*fake, "contact_id" to contact.id, "follow_up_date" to "2026-06-15")
        val paths = listOf("organizations/${organization.id}", "contacts/${contact.id}", "deals/${deal.id}", "activities/${activity.id}")
        person = teammate(1)
        for (path in paths) {
            val first = get(path)
            assertEquals(teammate(0).email, first["created_by"].stringValue())
            assertEquals(teammate(0).email, first["updated_by"].stringValue())
            val field = if (path.startsWith("activities")) "done" to true else "name" to "Changed"
            val saved = patch(path, *fake, field)
            assertEquals(teammate(0).email, saved["created_by"].stringValue())
            assertEquals(person.email, saved["updated_by"].stringValue())
        }
        val path = "deals/${deal.id}"
        patch(path, "stage" to "proposal")
        assertEquals(person.email, get("$path/timeline").json[0]["created_by"].stringValue())
        person = teammate(2)
        val moved = post("$path/move", "stage" to "won")
        assertEquals(person.email, moved["updated_by"].stringValue())
        assertEquals(person.email, get("$path/timeline").json[0]["created_by"].stringValue())
    }

    @Test
    fun `unlinking changes only the links and versions`() {
        val org = createOrganization()
        val contact = createContact("organization_id" to org.id)
        val deal = createDeal("contact_id" to contact.id, "organization_id" to org.id)
        person = teammate(1)
        delete("organizations/${org.id}")
        for (path in listOf("contacts/${contact.id}", "deals/${deal.id}")) {
            val row = get(path)
            assertEquals(teammate(0).email, row["updated_by"].stringValue())
            assertEquals(2, row["version"].intValue())
        }
        delete("contacts/${contact.id}")
        val row = get("deals/${deal.id}")
        assertEquals(teammate(0).email, row["updated_by"].stringValue())
        assertEquals(3, row["version"].intValue())
    }
}
