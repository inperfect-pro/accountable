package accountable.crm

import accountable.ApiTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import kotlin.test.assertEquals

class ContactsTest : ApiTest() {
    @Test
    fun `create, read, update and delete`() {
        val organization = createOrganization("name" to "Cobalt Retail")
        val created =
            createContact("name" to "Lena Ortiz", "email" to "lena@cobalt.example", "organization_id" to organization.id)
        val path = "contacts/${created.id}"

        assertEquals(created.json, get(path).json)
        assertEquals("lead", created["status"].stringValue())
        assertEquals("Cobalt Retail", created["organization_name"].stringValue())

        val updated = patch(path, "status" to "customer", "organization_id" to null)
        assertEquals("customer", updated["status"].stringValue())
        assertEquals(json(null), updated["organization_id"])
        assertEquals(json(null), updated["organization_name"])
        assertEquals("lena@cobalt.example", updated["email"].stringValue())

        assertEquals(204, delete(path).status)
        assertEquals(404, get(path).status)
    }

    @ParameterizedTest
    @ValueSource(strings = ["lena", "lena@cobalt", "lena @cobalt.example", "@cobalt.example"])
    fun `an email must look like an email`(email: String) {
        assertErrors(
            post("contacts", "name" to "Lena", "email" to email),
            "email" to "Enter an email address like name@company.com.",
        )
    }

    @Test
    fun `email is optional`() {
        assertEquals(json(null), createContact("email" to "")["email"])
    }

    @Test
    fun `everything wrong is listed at once, with a link to a record that is gone`() {
        assertErrors(
            post("contacts", "status" to "friend", "phone" to 555, "email" to listOf("a"), "organization_id" to 999),
            "name" to "This field is required.",
            "status" to "Choose one of the options.",
            "phone" to "Enter text.",
            "email" to "Enter text.",
            "organization_id" to "That organization no longer exists.",
        )
        assertErrors(
            post("contacts", "name" to "Lena", "organization_id" to 999),
            "organization_id" to "That organization no longer exists.",
        )
        assertEquals(0, get("contacts")["total"].intValue())
    }

    @Test
    fun `filter by status and organization`() {
        val organization = createOrganization().id
        createContact("name" to "A", "status" to "lead")
        createContact("name" to "B", "status" to "customer", "organization_id" to organization)
        createContact("name" to "C", "status" to "customer")

        assertEquals(listOf("B", "C"), names("contacts", "status" to "customer"))
        assertEquals(listOf("B"), names("contacts", "organization_id" to organization))
        assertEquals(emptyList(), names("contacts", "status" to "lead", "organization_id" to organization))
    }
}
