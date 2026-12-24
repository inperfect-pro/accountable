package accountable.crm.adapter.outbound.persistence

import accountable.crm.application.BulkStore
import accountable.crm.domain.Activity
import accountable.crm.domain.Contact
import accountable.crm.domain.Deal
import accountable.crm.domain.Organization
import org.jetbrains.exposed.v1.jdbc.batchInsert
import org.springframework.stereotype.Repository

@Repository
class SqlBulkStore : BulkStore {
    override fun insertAll(
        organizations: List<Organization>,
        contacts: List<Contact>,
        deals: List<Deal>,
        activities: List<Activity>,
    ) {
        Organizations.batchInsert(organizations, shouldReturnGeneratedValues = false) {
            write(it)
        }
        Contacts.batchInsert(contacts, shouldReturnGeneratedValues = false) {
            write(it)
        }
        Deals.batchInsert(deals, shouldReturnGeneratedValues = false) {
            write(it)
        }
        Activities.batchInsert(activities, shouldReturnGeneratedValues = false) {
            write(it)
        }
    }
}
