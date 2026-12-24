package accountable.crm.adapter.outbound.persistence

import accountable.crm.domain.Activity
import accountable.crm.domain.Contact
import accountable.crm.domain.Deal
import accountable.crm.domain.Organization
import org.jetbrains.exposed.v1.core.statements.UpdateBuilder

// Which column each field of a record is saved in. The id is left to the statement.

internal fun UpdateBuilder<*>.write(organization: Organization) {
    this[Organizations.name] = organization.name
    this[Organizations.website] = organization.website
    this[Organizations.industry] = organization.industry
    this[Organizations.notes] = organization.notes
    this[Organizations.createdBy] = organization.revision.createdBy.id
    this[Organizations.updatedBy] = organization.revision.updatedBy.id
    this[Organizations.version] = organization.revision.version
    this[Organizations.createdAt] = organization.createdAt
    this[Organizations.updatedAt] = organization.updatedAt
}

internal fun UpdateBuilder<*>.write(contact: Contact) {
    this[Contacts.name] = contact.name
    this[Contacts.email] = contact.email
    this[Contacts.phone] = contact.phone
    this[Contacts.jobTitle] = contact.jobTitle
    this[Contacts.organizationId] = contact.organizationId
    this[Contacts.status] = contact.status
    this[Contacts.createdBy] = contact.revision.createdBy.id
    this[Contacts.updatedBy] = contact.revision.updatedBy.id
    this[Contacts.version] = contact.revision.version
    this[Contacts.createdAt] = contact.createdAt
    this[Contacts.updatedAt] = contact.updatedAt
}

internal fun UpdateBuilder<*>.write(deal: Deal, moved: Boolean = true) {
    this[Deals.name] = deal.name
    this[Deals.organizationId] = deal.organizationId
    this[Deals.contactId] = deal.contactId
    this[Deals.stage] = deal.stage
    this[Deals.valueCents] = deal.valueCents
    this[Deals.probability] = deal.probability
    this[Deals.closeDate] = deal.closeDate
    if (moved) this[Deals.position] = deal.position
    this[Deals.createdBy] = deal.revision.createdBy.id
    this[Deals.updatedBy] = deal.revision.updatedBy.id
    this[Deals.version] = deal.revision.version
    this[Deals.createdAt] = deal.createdAt
    this[Deals.updatedAt] = deal.updatedAt
}

internal fun UpdateBuilder<*>.write(activity: Activity) {
    this[Activities.type] = activity.type
    this[Activities.contactId] = activity.contactId
    this[Activities.dealId] = activity.dealId
    this[Activities.description] = activity.description
    this[Activities.happenedAt] = activity.happenedAt
    this[Activities.followUpDate] = activity.followUpDate
    this[Activities.done] = activity.done
    this[Activities.fromStage] = activity.fromStage
    this[Activities.toStage] = activity.toStage
    this[Activities.createdBy] = activity.revision.createdBy.id
    this[Activities.updatedBy] = activity.revision.updatedBy.id
    this[Activities.version] = activity.revision.version
    this[Activities.createdAt] = activity.createdAt
    this[Activities.updatedAt] = activity.updatedAt
}
