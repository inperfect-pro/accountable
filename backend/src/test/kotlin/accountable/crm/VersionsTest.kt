package accountable.crm

import accountable.ApiTest
import org.junit.jupiter.api.Test
import org.springframework.http.HttpMethod
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import kotlin.test.assertEquals

class VersionsTest : ApiTest() {
    @Test
    fun `updates, done and deletes require the current version`() {
        val contact = createContact()
        val activity = createActivity("contact_id" to contact.id, "follow_up_date" to "2026-07-01")
        val paths = listOf(
            "organizations/${createOrganization().id}",
            "contacts/${contact.id}",
            "deals/${createDeal().id}",
            "activities/${activity.id}",
        )
        for (path in paths) {
            val field = if (path.startsWith("activities")) "done" to true else "name" to "First"
            assertEquals(422, send(HttpMethod.PATCH, path, "{}").status)
            assertEquals(422, send(HttpMethod.DELETE, path).status)
            assertEquals(2, patch(path, field, "version" to 1)["version"].intValue())
            assertEquals(409, patch(path, field, "version" to 1).status)
            assertEquals(409, send(HttpMethod.DELETE, path, params = mapOf("version" to 1)).status)
            assertEquals(2, get(path)["version"].intValue())
        }
    }

    @Test
    fun `only a stage change raises the version and a stale move logs nothing`() {
        val path = "deals/${createDeal().id}"
        assertEquals(422, send(HttpMethod.POST, "$path/move", """{"stage":"won"}""").status)
        assertEquals(1, post("$path/move", "stage" to "new")["version"].intValue())
        assertEquals(2, post("$path/move", "stage" to "proposal")["version"].intValue())
        assertEquals(409, post("$path/move", "stage" to "lost", "version" to 1).status)
        assertEquals(1, get("$path/timeline").json.size())
    }

    @Test
    fun `an old form whose link was deleted meanwhile hears that the record changed`() {
        val organization = createOrganization()
        val main = createContact()
        val contact = "contacts/${createContact("organization_id" to organization.id).id}"
        val deal = "deals/${createDeal("organization_id" to organization.id, "contact_id" to main.id).id}"
        delete("organizations/${organization.id}")
        delete("contacts/${main.id}")
        val gone = "That organization no longer exists."

        assertEquals(409, patch(contact, "organization_id" to organization.id, "version" to 1).status)
        assertEquals(409, patch(deal, "organization_id" to organization.id, "contact_id" to main.id, "version" to 1).status)

        // With the latest version, or something else to put right first, the link is what is wrong.
        assertErrors(patch(contact, "organization_id" to organization.id), "organization_id" to gone)
        assertErrors(patch(deal, "organization_id" to organization.id), "organization_id" to gone)
        assertErrors(
            patch(contact, "name" to " ", "organization_id" to organization.id, "version" to 1),
            "name" to "This field is required.",
            "organization_id" to gone,
        )
    }

    @Test
    fun `two concurrent edits from one version have exactly one winner`() {
        val path = "organizations/${createOrganization().id}"
        val start = CyclicBarrier(2)
        Executors.newFixedThreadPool(2).use { pool ->
            val saves = listOf("Left", "Right").map { name ->
                pool.submit<Int> {
                    start.await()
                    send(HttpMethod.PATCH, path, """{"name":"$name","version":1}""").status
                }
            }
            assertEquals(listOf(200, 409), saves.map { it.get() }.sorted())
        }
        assertEquals(2, get(path)["version"].intValue())
    }
}
