package accountable.crm

import accountable.ApiTest
import accountable.TODAY
import accountable.crm.application.Activities
import accountable.crm.application.ActivityFields
import accountable.crm.application.ContactFields
import accountable.crm.application.Contacts
import accountable.crm.application.DealFields
import accountable.crm.application.Deals
import accountable.crm.application.OrganizationFields
import accountable.crm.application.Organizations
import accountable.crm.domain.ActivityType
import accountable.shared.application.Field.Given
import accountable.shared.domain.Invalid
import accountable.shared.domain.Problems
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import javax.sql.DataSource
import kotlin.test.assertContains
import kotlin.test.assertEquals

private const val REQUIRED = "This field is required."

/** The use cases refuse bad values by themselves, whoever calls them. */
class FieldRulesTest : ApiTest() {
    @Autowired
    private lateinit var organizations: Organizations

    @Autowired
    private lateinit var contacts: Contacts

    @Autowired
    private lateinit var deals: Deals

    @Autowired
    private lateinit var activities: Activities

    private fun errorsOf(use: () -> Unit) = assertThrows<Invalid> { use() }.errors

    @Test
    fun `a new record needs its required fields`() {
        assertEquals(mapOf("name" to REQUIRED), errorsOf { organizations.create(person, OrganizationFields()) })
        assertEquals(mapOf("name" to REQUIRED), errorsOf { contacts.create(person, ContactFields()) })
        assertEquals(
            mapOf("name" to REQUIRED, "value_cents" to REQUIRED, "close_date" to REQUIRED),
            errorsOf { deals.create(person, DealFields()) },
        )
        assertEquals(
            mapOf("type" to REQUIRED, "description" to REQUIRED, "form" to "Choose either a contact or a deal."),
            errorsOf { activities.create(person, ActivityFields()) },
        )
    }

    @Test
    fun `values that break a rule are all listed`() {
        assertEquals(
            mapOf("name" to REQUIRED, "email" to "Enter an email address like name@company.com."),
            errorsOf { contacts.create(person, ContactFields(name = Given(" "), email = Given("ann@lumen"))) },
        )
        assertEquals(
            mapOf("value_cents" to "Must be 0 or more.", "probability" to "Must be 100 or less."),
            errorsOf {
                deals.create(
                    person,
                    DealFields(
                        name = Given("Kiosks"),
                        valueCents = Given(-1),
                        probability = Given(150),
                        closeDate = Given(TODAY),
                    ),
                )
            },
        )
        val byHand = ActivityFields(type = Given(ActivityType.STAGE_CHANGE), description = Given(""))
        assertEquals(
            mapOf("type" to "Choose one of the options.", "description" to REQUIRED),
            errorsOf { activities.create(person, byHand.copy(contactId = Given(createContact("name" to "Ann").id))) },
        )
    }

    @Test
    fun `a text that an index holds has a longest length, whatever its letters`() {
        // Three bytes a letter and no repetition, which is the most that an index has to hold.
        val longest = String(CharArray(255) { '\u4e00' + it * 7 })
        val email = longest.take(243) + "@example.com"
        val tooLong = "Must be 255 characters or fewer."

        createOrganization("name" to longest, "website" to longest, "industry" to longest, "notes" to longest.repeat(20))
        createContact("name" to longest, "email" to email, "phone" to longest, "job_title" to longest)
        createDeal("name" to longest)

        assertErrors(
            post("organizations", "name" to longest + "x", "website" to longest + "x", "industry" to longest + "x"),
            "name" to tooLong,
            "website" to tooLong,
            "industry" to tooLong,
        )
        assertErrors(
            post("contacts", "name" to longest + "x", "email" to "x$email", "phone" to longest + "x", "job_title" to longest + "x"),
            "name" to tooLong,
            "email" to tooLong,
            "phone" to tooLong,
            "job_title" to tooLong,
        )
        val deal = createDeal()
        assertErrors(patch("deals/${deal.id}", "name" to longest + "x"), "name" to tooLong)
    }

    /** Postgres refuses a long text in an index, so a new index on a text needs a rule for its length. */
    @Test
    fun `every text in an index refuses one that is too long for it`(@Autowired database: DataSource) {
        val indexed = database.connection.use { connection ->
            val rows = connection.createStatement().executeQuery(
                """SELECT DISTINCT indrelid::regclass::text, attname FROM pg_index
                   JOIN pg_class ON pg_class.oid = indrelid JOIN pg_attribute ON attrelid = indrelid AND attnum = ANY(indkey)
                   WHERE relnamespace = 'public'::regnamespace AND atttypid = 'text'::regtype""",
            )
            buildList { while (rows.next()) add(rows.getString(1) to rows.getString(2)) }
        }
        val paths = mapOf(
            "organizations" to "organizations/${createOrganization().id}",
            "contacts" to "contacts/${createContact().id}",
            "deals" to "deals/${createDeal().id}",
        )

        assertContains(indexed, "deals" to "name")
        for ((table, column) in indexed) {
            val reply = patch(paths.getValue(table), column to "x".repeat(3000))
            assertEquals(422, reply.status, "$table.$column")
            assertEquals(listOf(column), reply["errors"].propertyNames().toList())
        }
    }

    @Test
    fun `a change follows the same rules, but can leave fields out`() {
        val organization = createOrganization("name" to "Lumen").id
        val contact = createContact("name" to "Ann").id
        val deal = createDeal("name" to "Kiosks").id

        assertEquals(
            mapOf("name" to REQUIRED),
            errorsOf { organizations.update(person, 1, organization, OrganizationFields(name = Given("")), Problems()) },
        )
        assertEquals(
            setOf("email"),
            errorsOf { contacts.update(person, 1, contact, ContactFields(email = Given("ann")), Problems()) }.keys,
        )
        assertEquals(
            mapOf("value_cents" to "Enter an amount up to $100,000,000,000.", "probability" to "Must be 0 or more."),
            errorsOf { deals.update(person, 1, deal, DealFields(valueCents = Given(Long.MAX_VALUE), probability = Given(-1))) },
        )
        assertEquals("Ann", contacts.update(person, 1, contact, ContactFields(), Problems()).name)
    }
}
