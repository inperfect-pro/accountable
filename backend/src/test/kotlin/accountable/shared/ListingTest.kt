package accountable.shared

import accountable.ApiTest
import accountable.Reply
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import kotlin.test.assertEquals

class ListingTest : ApiTest() {
    @ParameterizedTest
    @ValueSource(strings = ["ACME", "robot", "acme.example"])
    fun `organizations are searched by name, industry and website`(term: String) {
        createOrganization("name" to "Acme", "industry" to "Robotics", "website" to "acme.example")
        createOrganization("name" to "Other", "industry" to "Farming", "website" to "other.example")

        assertEquals(listOf("Acme"), names("organizations", "q" to term))
    }

    @ParameterizedTest
    @ValueSource(strings = ["priya", "raman@", "555-01", "buyer", "HARBOR"])
    fun `contacts are searched by name, email, phone, job title and organization`(term: String) {
        val harbor = createOrganization("name" to "Harbor Logistics")
        createContact(
            "name" to "Priya Raman",
            "email" to "raman@harbor.example",
            "phone" to "555-0142",
            "job_title" to "Head buyer",
            "organization_id" to harbor.id,
        )
        createContact("name" to "Sam Okafor")

        assertEquals(listOf("Priya Raman"), names("contacts", "q" to term))
    }

    @ParameterizedTest
    @ValueSource(strings = ["rollout", "fleetwise", "marcus"])
    fun `deals are searched by name, organization and contact`(term: String) {
        val organization = createOrganization("name" to "Fleetwise")
        val contact = createContact("name" to "Marcus Bell")
        createDeal("name" to "Tracking rollout", "organization_id" to organization.id, "contact_id" to contact.id)
        createDeal("name" to "Other")

        assertEquals(listOf("Tracking rollout"), names("deals", "q" to term))
    }

    @Test
    fun `case also matches Polish letters`() {
        createContact("name" to "Łukasz")
        assertEquals(listOf("Łukasz"), names("contacts", "q" to "łUKASZ"))
    }

    @Test
    fun `percent, underscore and backslash are searched for as typed`() {
        listOf("100% Cotton", "1000 Cotton", "a_b", "axb", """c\d""").forEach { createOrganization("name" to it) }

        assertEquals(listOf("100% Cotton"), names("organizations", "q" to "100%"))
        assertEquals(listOf("a_b"), names("organizations", "q" to "a_b"))
        assertEquals(listOf("""c\d"""), names("organizations", "q" to """c\d"""))
    }

    private fun assertSorts(
        path: String,
        columns: List<String>,
        expected: List<String>,
    ) {
        for (column in columns) {
            assertEquals(expected, names(path, "sort" to column, "order" to "asc"), column)
            assertEquals(expected.reversed(), names(path, "sort" to column, "order" to "desc"), column)
        }
    }

    @Test
    fun `every organization column sorts both ways`() {
        // Row n is the nth smallest in every column.
        listOf("alpha", "Bravo", "charlie").forEachIndexed { number, name ->
            val organization = createOrganization("name" to name, "industry" to "i$number", "website" to "w$number")
            repeat(number) {
                createContact("organization_id" to organization.id)
                createDeal("organization_id" to organization.id, "value_cents" to 100)
            }
        }

        val columns = listOf("name", "industry", "website", "contact_count", "open_deal_count", "open_value_cents")
        assertSorts("organizations", columns, listOf("alpha", "Bravo", "charlie"))
    }

    @Test
    fun `every contact column sorts both ways`() {
        val organizations = listOf("a org", "B org", "c org").map { createOrganization("name" to it) }
        listOf("ann" to "lead", "Ben" to "qualified", "cy" to "customer").forEachIndexed { number, (name, status) ->
            createContact(
                "name" to name,
                "status" to status,
                "organization_id" to organizations[number].id,
                "job_title" to "t$number",
                "email" to "e$number@x.example",
                "phone" to "p$number",
            )
        }

        val columns = listOf("name", "organization_name", "job_title", "email", "phone", "status")
        assertSorts("contacts", columns, listOf("ann", "Ben", "cy"))
    }

    @Test
    fun `every deal column sorts both ways`() {
        listOf("one" to "new", "Two" to "proposal", "zed" to "won").forEachIndexed { number, (name, stage) ->
            createDeal(
                "name" to name,
                "stage" to stage,
                "organization_id" to createOrganization("name" to "o$number").id,
                "contact_id" to createContact("name" to "c$number").id,
                "value_cents" to (number + 1) * 1000,
                "probability" to (number + 1) * 10,
                "close_date" to "2026-0${number + 7}-01",
            )
        }

        val columns =
            listOf(
                "name",
                "organization_name",
                "contact_name",
                "stage",
                "value_cents",
                "probability",
                "expected_cents",
                "close_date",
            )
        assertSorts("deals", columns, listOf("one", "Two", "zed"))
    }

    @Test
    fun `rows without a value come last, both ways`() {
        createOrganization("name" to "none")
        createOrganization("name" to "some", "industry" to "Food")

        for (order in listOf("asc", "desc")) {
            assertEquals(listOf("some", "none"), names("organizations", "sort" to "industry", "order" to order))
        }
    }

    @ParameterizedTest
    @ValueSource(strings = ["organizations", "contacts", "deals"])
    fun `an unknown sort column is refused`(path: String) {
        assertErrors(get(path, "sort" to "secret"), "sort" to "You can't sort by that column.")
    }

    @Test
    fun `everything wrong in the address is listed at once`() {
        assertErrors(
            get(
                "contacts",
                "sort" to "secret",
                "order" to "up",
                "page" to 0,
                "page_size" to "many",
                "status" to "friend",
                "organization_id" to "x",
            ),
            "sort" to "You can't sort by that column.",
            "order" to "Choose one of the options.",
            "page" to "Must be 1 or more.",
            "page_size" to "Enter a whole number.",
            "status" to "Choose one of the options.",
            "organization_id" to "Enter a whole number.",
        )
    }

    @ParameterizedTest
    @ValueSource(strings = ["organizations", "contacts", "deals"])
    fun `25 rows a page, with the total`(path: String) {
        val create: () -> Reply =
            when (path) {
                "organizations" -> ({ createOrganization() })
                "contacts" -> ({ createContact() })
                else -> ({ createDeal() })
            }
        repeat(27) { create() }

        fun figures(reply: Reply) =
            listOf(reply["items"].size(), reply["total"].intValue(), reply["page"].intValue(), reply["page_size"].intValue())

        assertEquals(listOf(25, 27, 1, 25), figures(get(path)))
        assertEquals(listOf(2, 27, 2, 25), figures(get(path, "page" to 2)))
        assertEquals(listOf(0, 27, 3, 25), figures(get(path, "page" to 3)))
    }

    @Test
    fun `a page has at most 100 rows`() {
        assertErrors(get("deals", "page_size" to 101), "page_size" to "Must be 100 or less.")
    }
}
