package accountable.crm.adapter.outbound.persistence

import accountable.crm.application.ContactFilter
import accountable.crm.application.ContactSort
import accountable.crm.application.ContactStore
import accountable.crm.domain.Contact
import accountable.crm.domain.ContactStatus
import accountable.shared.adapter.outbound.persistence.has
import accountable.shared.adapter.outbound.persistence.keep
import accountable.shared.adapter.outbound.persistence.page
import accountable.shared.application.Listing
import accountable.shared.application.Page
import org.jetbrains.exposed.v1.core.Expression
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.leftJoin
import org.jetbrains.exposed.v1.core.lowerCase
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.insertReturning
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.update
import org.springframework.stereotype.Repository

@Repository
class SqlContactStore : ContactStore {
    private fun query() = (Contacts leftJoin Organizations).withPeople(Contacts)
        .select(Contacts.recordColumns + Organizations.name)

    private fun read(row: ResultRow) =
        Contact(
            id = row[Contacts.id],
            revision = Contacts.revision(row),
            name = row[Contacts.name],
            email = row[Contacts.email],
            phone = row[Contacts.phone],
            jobTitle = row[Contacts.jobTitle],
            organizationId = row[Contacts.organizationId],
            status = row[Contacts.status],
            createdAt = row[Contacts.createdAt],
            updatedAt = row[Contacts.updatedAt],
            organizationName = row.getOrNull(Organizations.name),
        )

    private fun sortedBy(sort: ContactSort): Expression<*> =
        when (sort) {
            ContactSort.NAME -> Contacts.name.lowerCase()
            ContactSort.ORGANIZATION_NAME -> Organizations.name.lowerCase()
            ContactSort.JOB_TITLE -> Contacts.jobTitle.lowerCase()
            ContactSort.EMAIL -> Contacts.email.lowerCase()
            ContactSort.PHONE -> Contacts.phone
            ContactSort.STATUS -> inOrder(Contacts.status, ContactStatus.entries)
        }

    override fun page(
        listing: Listing<ContactSort>,
        filter: ContactFilter,
    ): Page<Contact> {
        val query = query()
        filter.status?.let { query.andWhere { Contacts.status eq it } }
        filter.organizationId?.let { query.andWhere { Contacts.organizationId eq it } }
        return query.page(
            listing,
            searched = listOf(Contacts.name, Contacts.email, Contacts.phone, Contacts.jobTitle, Organizations.name),
            sortedBy = sortedBy(listing.sort),
            id = Contacts.id,
            read = ::read,
        )
    }

    override fun find(id: Long) = query().where { Contacts.id eq id }.singleOrNull()?.let(::read)

    override fun exists(id: Long) = Contacts.has(id)

    override fun keep(id: Long) = Contacts.keep(id)

    override fun insert(contact: Contact) =
        Contacts.insertReturning(listOf(Contacts.id)) { it.write(contact) }.single()[Contacts.id]

    override fun update(contact: Contact) {
        val saved = Contacts.update({ Contacts.matches(contact.id, contact.revision.version - 1) }) {
            it.write(contact)
        }
        checkSaved(saved)
    }

    override fun delete(id: Long, version: Long) = Contacts.remove(id, version)
}
