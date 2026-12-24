package accountable.crm

import accountable.ApiTest
import accountable.Reply
import kotlin.test.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource

class SearchTest : ApiTest() {
    private fun search(text: String): Reply = get("search", "q" to text).also { assertEquals(200, it.status, it.text) }

    private fun Reply.names(group: String) = this[group]["items"].values().map { it["name"].stringValue() }

    @Test
    fun `finds each kind of record by part of its name, with what tells it apart`() {
        val harbor = createOrganization("name" to "Harbor Logistics", "industry" to "Transport")
        val nora = createContact("name" to "Nora Harborne", "organization_id" to harbor.id)
        val alone = createContact("name" to "Al Harbor", "email" to "al@x.example")
        val deal = createDeal("name" to "Old harbor lease", "stage" to "proposal", "organization_id" to harbor.id)
        createDeal("name" to "Something else", "organization_id" to harbor.id, "contact_id" to nora.id)

        fun item(record: Reply, organization: String? = null, stage: String? = null) =
            mapOf("id" to record.id, "name" to record["name"], "organization_name" to organization, "stage" to stage)
        val expected =
            mapOf(
                "organizations" to mapOf("items" to listOf(item(harbor)), "total" to 1),
                "contacts" to mapOf("items" to listOf(item(alone), item(nora, "Harbor Logistics")), "total" to 2),
                "deals" to mapOf("items" to listOf(item(deal, "Harbor Logistics", "proposal")), "total" to 1),
            )
        assertEquals(json(expected), search("arbor").json)
    }

    @ParameterizedTest
    @ValueSource(strings = ["łukasz", "Łukasz", "ŁUKASZ", "  łukasz  "])
    fun `case and the spaces around the text don't matter, and accents do`(text: String) {
        createContact("name" to "Łukasz Nowak")
        createContact("name" to "Lukasz Kowal")

        assertEquals(listOf("Łukasz Nowak"), search(text).names("contacts"))
    }

    @ParameterizedTest
    @ValueSource(strings = ["İpek", "ΟΣ", "ẞ", "ǅ"])
    fun `a name is found as it is written, whatever its letters, in the box and in the table`(name: String) {
        createContact("name" to "$name Review")

        for (text in listOf("$name Review", name)) {
            assertEquals(listOf("$name Review"), search(text).names("contacts"), text)
            assertEquals(listOf("$name Review"), names("contacts", "q" to text), text)
        }
    }

    @Test
    fun `signs that mean something to the database stand for themselves`() {
        listOf("100% Cotton", "1000 Cottons", "a_b", "acb", "back\\slash").forEach { createOrganization("name" to it) }

        assertEquals(listOf("100% Cotton"), search("0%").names("organizations"))
        assertEquals(listOf("a_b"), search("a_b").names("organizations"))
        assertEquals(listOf("back\\slash"), search("k\\s").names("organizations"))
    }

    @Test
    fun `names that start with the text come first, each part in alphabetical order`() {
        listOf("The North", "northwind", "A north", "North Star").forEach { createOrganization("name" to it) }

        assertEquals(listOf("North Star", "northwind", "A north", "The North"), search("north").names("organizations"))
    }

    @Test
    fun `shows the first 5 and counts them all`() {
        repeat(7) { createDeal("name" to "Renewal $it") }

        val deals = search("renewal")["deals"]
        assertEquals(5, deals["items"].size())
        assertEquals(7, deals["total"].intValue())
    }

    @Test
    fun `an empty search finds nothing`() {
        createOrganization()
        val nothing = mapOf("items" to emptyList<Any>(), "total" to 0)
        val expected = json(mapOf("organizations" to nothing, "contacts" to nothing, "deals" to nothing))

        for (reply in listOf(search(""), search("   "), get("search"))) assertEquals(expected, reply.json)
    }

    @Test
    fun `a character that Postgres can't hold is refused, in a search and in a record`() {
        val problem = "This has a character that can't be used."

        assertErrors(get("search", "q" to "a\u0000b"), "q" to problem)
        assertErrors(get("contacts", "q" to "a\u0000b"), "q" to problem)
        assertErrors(post("organizations", "name" to "a\u0000b"), "name" to problem)
    }
}
