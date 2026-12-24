package accountable.crm.adapter.outbound.persistence

import accountable.crm.application.OrganizationSort
import accountable.crm.application.OrganizationStore
import accountable.crm.domain.Organization
import accountable.crm.domain.Stage
import accountable.shared.adapter.outbound.persistence.has
import accountable.shared.adapter.outbound.persistence.keep
import accountable.shared.adapter.outbound.persistence.page
import accountable.shared.application.Listing
import org.jetbrains.exposed.v1.core.Expression
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.count
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.lowerCase
import org.jetbrains.exposed.v1.core.sum
import org.jetbrains.exposed.v1.jdbc.insertReturning
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.update
import org.springframework.stereotype.Repository

@Repository
class SqlOrganizationStore : OrganizationStore {
    private val isOpenDeal = (Deals.organizationId eq Organizations.id) and (Deals.stage inList Stage.OPEN)
    private val contactCount =
        figure(Contacts.select(Contacts.id.count()).where { Contacts.organizationId eq Organizations.id })
    private val openDealCount = figure(Deals.select(Deals.id.count()).where { isOpenDeal })
    private val openValue = figure(Deals.select(Deals.valueCents.sum()).where { isOpenDeal })

    private fun query() = Organizations.withPeople(Organizations)
        .select(Organizations.recordColumns + listOf(contactCount, openDealCount, openValue))

    private fun read(row: ResultRow) =
        Organization(
            id = row[Organizations.id],
            revision = Organizations.revision(row),
            name = row[Organizations.name],
            website = row[Organizations.website],
            industry = row[Organizations.industry],
            notes = row[Organizations.notes],
            createdAt = row[Organizations.createdAt],
            updatedAt = row[Organizations.updatedAt],
            contactCount = row[contactCount].toLong(),
            openDealCount = row[openDealCount].toLong(),
            openValueCents = row[openValue].toLong(),
        )

    private fun sortedBy(sort: OrganizationSort): Expression<*> =
        when (sort) {
            OrganizationSort.NAME -> Organizations.name.lowerCase()
            OrganizationSort.INDUSTRY -> Organizations.industry.lowerCase()
            OrganizationSort.WEBSITE -> Organizations.website.lowerCase()
            OrganizationSort.CONTACT_COUNT -> contactCount
            OrganizationSort.OPEN_DEAL_COUNT -> openDealCount
            OrganizationSort.OPEN_VALUE_CENTS -> openValue
        }

    override fun page(listing: Listing<OrganizationSort>) =
        query().page(
            listing,
            searched = listOf(Organizations.name, Organizations.industry, Organizations.website),
            sortedBy = sortedBy(listing.sort),
            id = Organizations.id,
            read = ::read,
        )

    override fun find(id: Long) = query().where { Organizations.id eq id }.singleOrNull()?.let(::read)

    override fun exists(id: Long) = Organizations.has(id)

    override fun keep(id: Long) = Organizations.keep(id)

    override fun insert(organization: Organization) =
        Organizations.insertReturning(listOf(Organizations.id)) { it.write(organization) }.single()[Organizations.id]

    override fun update(organization: Organization) {
        val saved = Organizations.update({ Organizations.matches(organization.id, organization.revision.version - 1) }) {
            it.write(organization)
        }
        checkSaved(saved)
    }

    override fun delete(id: Long, version: Long) = Organizations.remove(id, version)
}
