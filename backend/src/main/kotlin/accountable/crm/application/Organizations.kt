package accountable.crm.application

import accountable.crm.domain.Organization
import accountable.crm.domain.Revision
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

private const val KIND = "organization"

data class OrganizationFields(
    val name: Field<String> = Field.LeftOut,
    val website: Field<String?> = Field.LeftOut,
    val industry: Field<String?> = Field.LeftOut,
    val notes: Field<String?> = Field.LeftOut,
)

/** What deleting an organization unlinks. */
data class OrganizationImpact(
    val contacts: Long,
    val deals: Long,
)

@Service
@Transactional
class Organizations(
    private val organizations: OrganizationStore,
    private val deals: DealStore,
    private val time: TimeSource,
) {
    fun list(listing: Listing<OrganizationSort>) = organizations.page(listing)

    fun get(id: Long) = found(KIND, organizations.find(id))

    fun create(
        person: Person,
        fields: OrganizationFields,
        problems: Problems = Problems(),
    ): Organization {
        problems.checkGiven("name", fields.name)
        checkRules(fields, problems)
        problems.throwIfAny()
        val now = time.now()
        val organization =
            Organization(
                revision = Revision(person),
                name = fields.name.value(),
                website = fields.website.or(null),
                industry = fields.industry.or(null),
                notes = fields.notes.or(null),
                createdAt = now,
                updatedAt = now,
            )
        return get(organizations.insert(organization))
    }

    fun update(
        person: Person,
        version: Long,
        id: Long,
        fields: OrganizationFields,
        problems: Problems,
    ): Organization {
        checkRules(fields, problems)
        val current = problems.found(KIND, organizations.find(id))
        problems.throwIfAny()
        organizations.update(
            current.copy(
                revision = current.revision.changed(person, version),
                name = fields.name.or(current.name),
                website = fields.website.or(current.website),
                industry = fields.industry.or(current.industry),
                notes = fields.notes.or(current.notes),
                updatedAt = time.now(),
            ),
        )
        return get(id)
    }

    fun deleteImpact(id: Long) = OrganizationImpact(get(id).contactCount, deals.count(DealFilter(organizationId = id)))

    fun delete(id: Long, version: Long) {
        get(id)
        organizations.delete(id, version)
    }

    private fun checkRules(
        fields: OrganizationFields,
        problems: Problems,
    ) {
        problems.checkRule("name", fields.name, ::blankProblem)
        problems.checkRule("name", fields.name, ::lengthProblem)
        problems.checkRule("website", fields.website, ::lengthProblem)
        problems.checkRule("industry", fields.industry, ::lengthProblem)
    }
}
