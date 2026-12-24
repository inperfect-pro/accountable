package accountable.crm

import accountable.ApiTest
import accountable.Reply
import org.jetbrains.exposed.v1.jdbc.transactions.TransactionManager
import org.junit.jupiter.api.Test
import java.util.concurrent.Executors
import java.util.concurrent.Future
import kotlin.test.assertEquals
import kotlin.test.assertFalse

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

    /** The answer to a [request] that is sent while a teammate's delete of the record at [path] is being saved. */
    private fun whileDeleting(path: String, request: () -> Reply): Reply =
        Executors.newSingleThreadExecutor().use { teammate ->
            inTransaction {
                assertEquals(204, delete(path).status)
                teammate.submit<Reply> { request() }.also(::awaitBlocked)
            }.get()
        }

    /** Waits until the [request] is held up by this transaction. */
    private fun awaitBlocked(request: Future<Reply>) {
        val held = "SELECT 1 FROM pg_locks WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid))"
        while (TransactionManager.current().exec(held) { it.next() } != true) {
            assertFalse(request.isDone, "The request didn't wait for the delete.")
            Thread.sleep(5)
        }
    }

    @Test
    fun `linking to a record while a teammate deletes it says that it is gone`() {
        val noOrganization = "organization_id" to "That organization no longer exists."
        val noContact = "contact_id" to "That contact no longer exists."
        val noDeal = "deal_id" to "That deal no longer exists."
        val deal = arrayOf("name" to "Rollout", "value_cents" to 100, "close_date" to "2026-09-01")
        val note = arrayOf("type" to "note", "description" to "Spoke on the phone.")
        val savedContact = "contacts/${createContact().id}"
        val savedDeal = "deals/${createDeal().id}"

        fun organization() = createOrganization().id
        fun contact() = createContact().id

        fun assertGone(kind: String, id: Long, error: Pair<String, String>, save: (Pair<String, Long>) -> Reply) =
            assertErrors(whileDeleting("$kind/$id") { save(error.first to id) }, error)

        assertGone("organizations", organization(), noOrganization) { post("contacts", "name" to "Lena", it) }
        assertGone("organizations", organization(), noOrganization) { patch(savedContact, it) }
        assertGone("organizations", organization(), noOrganization) { post("deals", *deal, it) }
        assertGone("organizations", organization(), noOrganization) { patch(savedDeal, it) }
        assertGone("contacts", contact(), noContact) { post("deals", *deal, it) }
        assertGone("contacts", contact(), noContact) { patch(savedDeal, it) }
        assertGone("contacts", contact(), noContact) { post("activities", *note, it) }
        assertGone("deals", createDeal().id, noDeal) { post("activities", *note, it) }
    }
}
