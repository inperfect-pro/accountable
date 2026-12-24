package accountable.crm.adapter.outbound.persistence

import accountable.crm.application.DealFilter
import accountable.crm.application.DealSort
import accountable.crm.application.DealStore
import accountable.crm.domain.Deal
import accountable.crm.domain.Stage
import accountable.shared.adapter.outbound.persistence.has
import accountable.shared.adapter.outbound.persistence.keep
import accountable.shared.adapter.outbound.persistence.page
import accountable.shared.application.Listing
import org.jetbrains.exposed.v1.core.CustomFunction
import org.jetbrains.exposed.v1.core.Expression
import org.jetbrains.exposed.v1.core.JoinType
import org.jetbrains.exposed.v1.core.LongColumnType
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.TextColumnType
import org.jetbrains.exposed.v1.core.between
import org.jetbrains.exposed.v1.core.castTo
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.longLiteral
import org.jetbrains.exposed.v1.core.lowerCase
import org.jetbrains.exposed.v1.core.min
import org.jetbrains.exposed.v1.core.or
import org.jetbrains.exposed.v1.core.times
import org.jetbrains.exposed.v1.jdbc.Query
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.insertReturning
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.update
import org.springframework.stereotype.Repository
import java.time.LocalDate

@Repository
class SqlDealStore : DealStore {
    /** Deals with the names of their organization and contact. */
    private fun query() =
        Deals
            .join(Organizations, JoinType.LEFT, Deals.organizationId, Organizations.id)
            .join(Contacts, JoinType.LEFT, Deals.contactId, Contacts.id)
            .withPeople(Deals)
            .select(Deals.recordColumns + Organizations.name + Contacts.name)

    private fun read(row: ResultRow) =
        Deal(
            id = row[Deals.id],
            revision = Deals.revision(row),
            name = row[Deals.name],
            organizationId = row[Deals.organizationId],
            contactId = row[Deals.contactId],
            stage = row[Deals.stage],
            valueCents = row[Deals.valueCents],
            probability = row[Deals.probability],
            closeDate = row[Deals.closeDate],
            position = row[Deals.position],
            createdAt = row[Deals.createdAt],
            updatedAt = row[Deals.updatedAt],
            organizationName = row.getOrNull(Organizations.name),
            contactName = row.getOrNull(Contacts.name),
        )

    private fun Query.with(filter: DealFilter): Query {
        filter.organizationId?.let { andWhere { Deals.organizationId eq it } }
        filter.contactId?.let { andWhere { Deals.contactId eq it } }
        return this
    }

    private fun sortedBy(sort: DealSort): Expression<*> =
        when (sort) {
            DealSort.NAME -> Deals.name.lowerCase()
            DealSort.ORGANIZATION_NAME -> Organizations.name.lowerCase()
            DealSort.CONTACT_NAME -> Contacts.name.lowerCase()
            DealSort.STAGE -> inOrder(Deals.stage, Stage.entries)
            DealSort.VALUE_CENTS -> Deals.valueCents
            DealSort.PROBABILITY -> Deals.probability
            DealSort.EXPECTED_CENTS -> Deals.valueCents * Deals.probability.castTo(LongColumnType())
            DealSort.CLOSE_DATE -> Deals.closeDate
        }

    override fun page(
        listing: Listing<DealSort>,
        filter: DealFilter,
    ) = query().with(filter).page(
        listing,
        searched = listOf(Deals.name, Organizations.name, Contacts.name),
        sortedBy = sortedBy(listing.sort),
        id = Deals.id,
        read = ::read,
    )

    override fun count(filter: DealFilter) = Deals.select(Deals.id).with(filter).count()

    override fun all() = query().map(::read)

    override fun onBoard(
        stages: List<Stage>,
        closedFrom: LocalDate,
        closedTo: LocalDate,
    ) = query()
        .where { (Deals.stage inList Stage.OPEN) or Deals.closeDate.between(closedFrom, closedTo) }
        .andWhere { Deals.stage inList stages }
        .orderBy(Deals.position to SortOrder.ASC, Deals.id to SortOrder.ASC)
        .map(::read)

    override fun find(id: Long) = query().where { Deals.id eq id }.singleOrNull()?.let(::read)

    override fun exists(id: Long) = Deals.has(id)

    override fun keep(id: Long) = Deals.keep(id)

    override fun insert(deal: Deal) = Deals.insertReturning(listOf(Deals.id)) { it.write(deal) }.single()[Deals.id]

    override fun lockBoard() {
        // One transaction at a time computes card positions, even across app instances.
        select(CustomFunction<String>("pg_advisory_xact_lock", TextColumnType(), longLiteral(27101))).single()
    }

    override fun reorder(deal: Deal) {
        val saved = Deals.update({ Deals.matches(deal.id, deal.revision.version) }) {
            it[position] = deal.position
            it[updatedAt] = deal.updatedAt
            it[updatedBy] = deal.revision.updatedBy.id
        }
        checkSaved(saved)
    }

    override fun update(deal: Deal, moved: Boolean) {
        val saved = Deals.update({ Deals.matches(deal.id, deal.revision.version - 1) }) {
            it.write(deal, moved)
        }
        checkSaved(saved)
    }

    override fun delete(id: Long, version: Long) = Deals.remove(id, version)

    override fun highestCard(stage: Stage): Double? {
        val lowest = Deals.position.min()
        return Deals.select(lowest).where { Deals.stage eq stage }.single()[lowest]
    }

    override fun column(stage: Stage) =
        Deals
            .select(Deals.id)
            .where { Deals.stage eq stage }
            .orderBy(Deals.position to SortOrder.ASC, Deals.id to SortOrder.ASC)
            .map { it[Deals.id] }

    override fun place(
        id: Long,
        position: Double,
    ) {
        Deals.update({ Deals.id eq id }) { it[Deals.position] = position }
    }
}
