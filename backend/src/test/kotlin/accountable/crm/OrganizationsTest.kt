package accountable.crm

import accountable.ApiTest
import org.junit.jupiter.api.Test
import kotlin.test.assertEquals

class OrganizationsTest : ApiTest() {
    @Test
    fun `create, read, update and delete`() {
        val created =
            createOrganization(
                "name" to " Northwind Ltd ",
                "website" to "northwind.example",
                "industry" to "Retail",
                "notes" to "Met at a fair.",
            )
        val path = "organizations/${created.id}"

        assertEquals(created.json, get(path).json)
        assertEquals(
            json(
                mapOf(
                    "id" to created.id,
                    "name" to "Northwind Ltd",
                    "website" to "northwind.example",
                    "industry" to "Retail",
                    "notes" to "Met at a fair.",
                    "created_by" to person.email,
                    "updated_by" to person.email,
                    "version" to 1,
                    "created_at" to "2026-06-15T12:00:00Z",
                    "updated_at" to "2026-06-15T12:00:00Z",
                    "contact_count" to 0,
                    "open_deal_count" to 0,
                    "open_value_cents" to 0,
                ),
            ),
            created.json,
        )

        val updated = patch(path, "industry" to "Wholesale", "notes" to "")
        assertEquals("Northwind Ltd", updated["name"].stringValue())
        assertEquals("Wholesale", updated["industry"].stringValue())
        assertEquals("northwind.example", updated["website"].stringValue())
        assertEquals(json(null), updated["notes"])

        assertEquals(204, delete(path).status)
        assertEquals(404, get(path).status)
        assertEquals(404, delete(path).status)
        assertEquals(404, patch(path, "name" to "Back").status)
    }

    @Test
    fun `a name is required when creating and updating`() {
        val required = "name" to "This field is required."
        assertErrors(post("organizations"), required)

        val created = createOrganization()
        for (name in listOf("", null)) assertErrors(patch("organizations/${created.id}", "name" to name), required)
    }

    @Test
    fun `counts contacts and open deals`() {
        val id = createOrganization().id
        createContact("organization_id" to id)
        createDeal("organization_id" to id, "value_cents" to 500_00)
        createDeal("organization_id" to id, "value_cents" to 900_00, "stage" to "won")

        val read = get("organizations/$id")

        assertEquals(
            listOf(1, 1, 500_00),
            listOf("contact_count", "open_deal_count", "open_value_cents").map { read[it].intValue() },
        )
    }
}
