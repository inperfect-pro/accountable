package accountable.crm.application

import accountable.crm.domain.Activity
import accountable.crm.domain.Contact
import accountable.crm.domain.ContactStatus
import accountable.crm.domain.Deal
import accountable.crm.domain.Organization
import accountable.crm.domain.Stage
import accountable.crm.domain.StageChange
import accountable.shared.application.Listing
import accountable.shared.application.Page
import java.time.LocalDate

// What the use cases need from the database. Saving takes the record's own fields and leaves out those
// that are looked up when it is read. An insert returns the new id, and a delete says if there was one.
// Keeping a record says if there is one, and until the transaction ends nobody can delete it.

enum class OrganizationSort { NAME, INDUSTRY, WEBSITE, CONTACT_COUNT, OPEN_DEAL_COUNT, OPEN_VALUE_CENTS }

interface OrganizationStore {
    fun page(listing: Listing<OrganizationSort>): Page<Organization>

    fun find(id: Long): Organization?

    fun exists(id: Long): Boolean

    fun keep(id: Long): Boolean

    fun insert(organization: Organization): Long

    fun update(organization: Organization)

    fun delete(id: Long, version: Long)
}

enum class ContactSort { NAME, ORGANIZATION_NAME, JOB_TITLE, EMAIL, PHONE, STATUS }

/** Which contacts to list. Null means any. */
data class ContactFilter(
    val status: ContactStatus?,
    val organizationId: Long?,
)

interface ContactStore {
    fun page(
        listing: Listing<ContactSort>,
        filter: ContactFilter,
    ): Page<Contact>

    fun find(id: Long): Contact?

    fun exists(id: Long): Boolean

    fun keep(id: Long): Boolean

    fun insert(contact: Contact): Long

    fun update(contact: Contact)

    fun delete(id: Long, version: Long)
}

enum class DealSort {
    NAME,
    ORGANIZATION_NAME,
    CONTACT_NAME,
    STAGE,
    VALUE_CENTS,
    PROBABILITY,
    EXPECTED_CENTS,
    CLOSE_DATE,
}

/** Which deals to list. Null means any. */
data class DealFilter(
    val organizationId: Long? = null,
    val contactId: Long? = null,
)

interface DealStore {
    fun page(
        listing: Listing<DealSort>,
        filter: DealFilter,
    ): Page<Deal>

    fun count(filter: DealFilter): Long

    fun all(): List<Deal>

    /** The deals in [stages] that are open or were closed in a period, in the order of their cards. */
    fun onBoard(
        stages: List<Stage>,
        closedFrom: LocalDate,
        closedTo: LocalDate,
    ): List<Deal>

    fun find(id: Long): Deal?

    fun exists(id: Long): Boolean

    fun keep(id: Long): Boolean

    fun insert(deal: Deal): Long

    fun update(deal: Deal, moved: Boolean = false)

    fun lockBoard()

    fun reorder(deal: Deal)

    fun delete(id: Long, version: Long)

    /** The position of the top card of a column, or null when the column is empty. */
    fun highestCard(stage: Stage): Double?

    /** The ids of a column's cards, top first. */
    fun column(stage: Stage): List<Long>

    fun place(
        id: Long,
        position: Double,
    )
}

interface ActivityStore {
    fun find(id: Long): Activity?

    fun insert(activity: Activity): Long

    fun update(activity: Activity)

    fun delete(id: Long, version: Long)

    fun countOfContact(contactId: Long): Long

    fun countOfDeal(dealId: Long): Long

    /** A contact's own activities and those on the deals where they are the main contact, newest first. */
    fun ofContact(contactId: Long): List<Activity>

    /** Newest first. */
    fun ofDeal(dealId: Long): List<Activity>

    /** The activities of an organization's contacts and deals, newest first. */
    fun ofOrganization(organizationId: Long): List<Activity>

    fun latest(count: Int): List<Activity>

    /** Follow-ups that aren't done, up to a day, soonest first. */
    fun followUpsTo(day: LocalDate): List<Activity>

    fun stageChanges(): List<StageChange>
}

/** Fills an empty database with records that already have their ids. */
interface BulkStore {
    fun insertAll(
        organizations: List<Organization>,
        contacts: List<Contact>,
        deals: List<Deal>,
        activities: List<Activity>,
    )
}
