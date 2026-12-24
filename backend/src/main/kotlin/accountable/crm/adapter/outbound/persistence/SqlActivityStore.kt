package accountable.crm.adapter.outbound.persistence

import accountable.crm.application.ActivityStore
import accountable.crm.domain.Activity
import accountable.crm.domain.ActivityType
import accountable.crm.domain.RecordKind
import accountable.crm.domain.RecordLink
import accountable.crm.domain.StageChange
import org.jetbrains.exposed.v1.core.JoinType
import org.jetbrains.exposed.v1.core.Op
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.alias
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.inSubQuery
import org.jetbrains.exposed.v1.core.lessEq
import org.jetbrains.exposed.v1.core.or
import org.jetbrains.exposed.v1.jdbc.Query
import org.jetbrains.exposed.v1.jdbc.insertReturning
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.update
import org.springframework.stereotype.Repository
import java.time.LocalDate

@Repository
class SqlActivityStore : ActivityStore {
    private val contactOrganization = Organizations.alias("contact_organization")
    private val dealOrganization = Organizations.alias("deal_organization")

    /** Activities with the names needed to link to their contact or deal. */
    private fun query(): Query {
        val contactOrganizationId = contactOrganization[Organizations.id]
        val dealOrganizationId = dealOrganization[Organizations.id]
        return Activities
            .join(Contacts, JoinType.LEFT, Activities.contactId, Contacts.id)
            .join(contactOrganization, JoinType.LEFT, Contacts.organizationId, contactOrganizationId)
            .join(Deals, JoinType.LEFT, Activities.dealId, Deals.id)
            .join(dealOrganization, JoinType.LEFT, Deals.organizationId, dealOrganizationId)
            .withPeople(Activities)
            .select(
                Activities.recordColumns +
                    listOf(
                        Contacts.name,
                        contactOrganization[Organizations.name],
                        Deals.name,
                        dealOrganization[Organizations.name],
                    ),
            )
    }

    private fun readRecord(row: ResultRow): RecordLink {
        val contactId = row[Activities.contactId]
        if (contactId != null) {
            val organization = row.getOrNull(contactOrganization[Organizations.name])
            return RecordLink(RecordKind.CONTACT, contactId, row[Contacts.name], organization)
        }
        val organization = row.getOrNull(dealOrganization[Organizations.name])
        return RecordLink(RecordKind.DEAL, checkNotNull(row[Activities.dealId]), row[Deals.name], organization)
    }

    private fun read(row: ResultRow) =
        Activity(
            id = row[Activities.id],
            revision = Activities.revision(row),
            type = row[Activities.type],
            record = readRecord(row),
            description = row[Activities.description],
            happenedAt = row[Activities.happenedAt],
            followUpDate = row[Activities.followUpDate],
            done = row[Activities.done],
            fromStage = row[Activities.fromStage],
            toStage = row[Activities.toStage],
            createdAt = row[Activities.createdAt],
            updatedAt = row[Activities.updatedAt],
        )

    private fun Query.newestFirst() = orderBy(Activities.happenedAt to SortOrder.DESC, Activities.id to SortOrder.DESC)

    private fun timeline(condition: Op<Boolean>) = query().where { condition }.newestFirst().map(::read)

    override fun find(id: Long) = query().where { Activities.id eq id }.singleOrNull()?.let(::read)

    override fun insert(activity: Activity) =
        Activities.insertReturning(listOf(Activities.id)) { it.write(activity) }.single()[Activities.id]

    override fun update(activity: Activity) {
        val saved = Activities.update({ Activities.matches(activity.id, activity.revision.version - 1) }) {
            it.write(activity)
        }
        checkSaved(saved)
    }

    override fun delete(id: Long, version: Long) = Activities.remove(id, version)

    override fun countOfContact(contactId: Long) =
        Activities.select(Activities.id).where { Activities.contactId eq contactId }.count()

    override fun countOfDeal(dealId: Long) = Activities.select(Activities.id).where { Activities.dealId eq dealId }.count()

    override fun ofContact(contactId: Long): List<Activity> {
        val led = Deals.select(Deals.id).where { Deals.contactId eq contactId }
        return timeline((Activities.contactId eq contactId) or (Activities.dealId inSubQuery led))
    }

    override fun ofDeal(dealId: Long) = timeline(Activities.dealId eq dealId)

    override fun ofOrganization(organizationId: Long): List<Activity> {
        val people = Contacts.select(Contacts.id).where { Contacts.organizationId eq organizationId }
        val sales = Deals.select(Deals.id).where { Deals.organizationId eq organizationId }
        return timeline((Activities.contactId inSubQuery people) or (Activities.dealId inSubQuery sales))
    }

    override fun latest(count: Int) = query().newestFirst().limit(count).map(::read)

    override fun followUpsTo(day: LocalDate) =
        query()
            .where { (Activities.followUpDate lessEq day) and (Activities.done eq false) }
            .orderBy(Activities.followUpDate to SortOrder.ASC, Activities.id to SortOrder.ASC)
            .map(::read)

    override fun stageChanges() =
        Activities
            .select(Activities.dealId, Activities.fromStage, Activities.toStage)
            .where { Activities.type eq ActivityType.STAGE_CHANGE }
            .map {
                StageChange(
                    checkNotNull(it[Activities.dealId]),
                    checkNotNull(it[Activities.fromStage]),
                    checkNotNull(it[Activities.toStage]),
                )
            }
}
