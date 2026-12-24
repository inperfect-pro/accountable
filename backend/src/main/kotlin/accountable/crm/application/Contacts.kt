package accountable.crm.application

import accountable.crm.domain.Contact
import accountable.crm.domain.ContactStatus
import accountable.crm.domain.Revision
import accountable.crm.domain.emailProblem
import accountable.shared.application.Field
import accountable.shared.application.Listing
import accountable.shared.application.TimeSource
import accountable.shared.application.or
import accountable.shared.application.value
import accountable.shared.domain.Person
import accountable.shared.domain.Problems
import accountable.shared.domain.blankProblem
import accountable.shared.domain.lengthProblem
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

private const val KIND = "contact"

data class ContactFields(
    val name: Field<String> = Field.LeftOut,
    val email: Field<String?> = Field.LeftOut,
    val phone: Field<String?> = Field.LeftOut,
    val jobTitle: Field<String?> = Field.LeftOut,
    val organizationId: Field<Long?> = Field.LeftOut,
    val status: Field<ContactStatus> = Field.LeftOut,
)

/** What deleting a contact unlinks (deals) and deletes (activities). */
data class ContactImpact(
    val deals: Long,
    val activities: Long,
)

@Service
@Transactional
class Contacts(
    private val contacts: ContactStore,
    private val organizations: OrganizationStore,
    private val deals: DealStore,
    private val activities: ActivityStore,
    private val time: TimeSource,
) {
    fun list(
        listing: Listing<ContactSort>,
        filter: ContactFilter,
    ) = contacts.page(listing, filter)

    fun get(id: Long) = found(KIND, contacts.find(id))

    fun create(
        person: Person,
        fields: ContactFields,
        problems: Problems = Problems(),
    ): Contact {
        problems.checkGiven("name", fields.name)
        checkRules(fields, problems)
        checkLinks(fields, problems)
        problems.throwIfAny()
        val now = time.now()
        val contact =
            Contact(
                revision = Revision(person),
                name = fields.name.value(),
                email = fields.email.or(null),
                phone = fields.phone.or(null),
                jobTitle = fields.jobTitle.or(null),
                organizationId = fields.organizationId.or(null),
                status = fields.status.or(ContactStatus.LEAD),
                createdAt = now,
                updatedAt = now,
            )
        return get(contacts.insert(contact))
    }

    fun update(
        person: Person,
        version: Long,
        id: Long,
        fields: ContactFields,
        problems: Problems,
    ): Contact {
        checkRules(fields, problems)
        val isWellFormed = problems.isEmpty
        checkLinks(fields, problems)
        val current = problems.found(KIND, contacts.find(id))
        // Deleting a linked record changes this one too. Say that first: the latest version no longer has the link.
        if (isWellFormed) current.revision.changed(person, version)
        problems.throwIfAny()
        contacts.update(
            current.copy(
                revision = current.revision.changed(person, version),
                name = fields.name.or(current.name),
                email = fields.email.or(current.email),
                phone = fields.phone.or(current.phone),
                jobTitle = fields.jobTitle.or(current.jobTitle),
                organizationId = fields.organizationId.or(current.organizationId),
                status = fields.status.or(current.status),
                updatedAt = time.now(),
            ),
        )
        return get(id)
    }

    fun deleteImpact(id: Long): ContactImpact {
        mustExist(KIND, contacts.exists(id))
        return ContactImpact(deals.count(DealFilter(contactId = id)), activities.countOfContact(id))
    }

    fun delete(id: Long, version: Long) {
        get(id)
        contacts.delete(id, version)
    }

    private fun checkRules(
        fields: ContactFields,
        problems: Problems,
    ) {
        problems.checkRule("name", fields.name, ::blankProblem)
        problems.checkRule("name", fields.name, ::lengthProblem)
        problems.checkRule("email", fields.email, ::lengthProblem)
        problems.checkRule("email", fields.email, ::emailProblem)
        problems.checkRule("phone", fields.phone, ::lengthProblem)
        problems.checkRule("job_title", fields.jobTitle, ::lengthProblem)
    }

    private fun checkLinks(
        fields: ContactFields,
        problems: Problems,
    ) = problems.checkLink("organization_id", "organization", fields.organizationId, organizations::keep)
}
