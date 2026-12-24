package accountable.crm.application

import accountable.crm.domain.Activity
import accountable.crm.domain.Deal
import accountable.crm.domain.Revision
import accountable.crm.domain.Stage
import accountable.crm.domain.probabilityProblem
import accountable.crm.domain.topPosition
import accountable.crm.domain.valueProblem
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
import java.time.Instant
import java.time.LocalDate

private const val KIND = "deal"

data class DealFields(
    val name: Field<String> = Field.LeftOut,
    val organizationId: Field<Long?> = Field.LeftOut,
    val contactId: Field<Long?> = Field.LeftOut,
    val stage: Field<Stage> = Field.LeftOut,
    val valueCents: Field<Long> = Field.LeftOut,
    /** Null for the stage's usual probability. */
    val probability: Field<Int?> = Field.LeftOut,
    val closeDate: Field<LocalDate> = Field.LeftOut,
)

/** What deleting a deal deletes with it. */
data class DealImpact(
    val activities: Long,
)

/** In the calls that take a time, null means now. The sample data uses them to make a history. */
@Service
@Transactional
class Deals(
    private val deals: DealStore,
    private val organizations: OrganizationStore,
    private val contacts: ContactStore,
    private val activities: ActivityStore,
    private val time: TimeSource,
) {
    fun list(
        listing: Listing<DealSort>,
        filter: DealFilter,
    ) = deals.page(listing, filter)

    fun get(id: Long) = found(KIND, deals.find(id))

    fun create(
        person: Person,
        fields: DealFields,
        problems: Problems = Problems(),
        at: Instant? = null,
    ): Deal {
        problems.checkGiven("name", fields.name)
        problems.checkGiven("value_cents", fields.valueCents)
        problems.checkGiven("close_date", fields.closeDate)
        checkRules(fields, problems)
        checkLinks(fields, problems)
        problems.throwIfAny()
        val now = at ?: time.now()
        deals.lockBoard()
        val stage = fields.stage.or(Stage.NEW)
        val deal =
            Deal(
                revision = Revision(person),
                name = fields.name.value(),
                organizationId = fields.organizationId.or(null),
                contactId = fields.contactId.or(null),
                stage = stage,
                valueCents = fields.valueCents.value(),
                probability = fields.probability.or(null) ?: stage.probability,
                closeDate = fields.closeDate.value(),
                position = topPosition(deals.highestCard(stage)),
                createdAt = now,
                updatedAt = now,
            )
        return get(deals.insert(deal))
    }

    fun update(
        person: Person,
        version: Long,
        id: Long,
        fields: DealFields,
        problems: Problems = Problems(),
        at: Instant? = null,
    ): Deal {
        checkRules(fields, problems)
        val isWellFormed = problems.isEmpty
        checkLinks(fields, problems)
        if (fields.stage is Field.Given) deals.lockBoard()
        val current = problems.found(KIND, deals.find(id))
        // Deleting a linked record changes this one too. Say that first: the latest version no longer has the link.
        if (isWellFormed) current.revision.changed(person, version)
        problems.throwIfAny()
        val changed =
            current.copy(
                revision = current.revision.changed(person, version),
                name = fields.name.or(current.name),
                organizationId = fields.organizationId.or(current.organizationId),
                contactId = fields.contactId.or(current.contactId),
                valueCents = fields.valueCents.or(current.valueCents),
                probability = fields.probability.or(null) ?: current.probability,
                closeDate = fields.closeDate.or(current.closeDate),
                updatedAt = at ?: time.now(),
            )
        val stage = fields.stage.or(current.stage)
        if (stage == current.stage) {
            deals.update(changed)
        } else {
            val moved = changed.movedTo(stage, fields.probability.or(null), fields.closeDate.or(null), time.today())
            saveMove(current, moved.copy(position = topPosition(deals.highestCard(stage))))
        }
        return get(id)
    }

    /** Puts a deal in its [position] of a column, which may be another one. */
    fun move(
        person: Person,
        version: Long,
        id: Long,
        stage: Stage,
        position: Double,
    ): Deal {
        val current = get(id)
        val revision = current.revision.changed(person, version)
        val placed = current.copy(position = position, updatedAt = time.now(), revision = revision)
        if (stage == current.stage) {
            deals.reorder(placed.copy(revision = revision.copy(version = version)))
        } else {
            saveMove(current, placed.movedTo(stage, probability = null, closeDate = null, time.today()))
        }
        return get(id)
    }

    fun deleteImpact(id: Long): DealImpact {
        mustExist(KIND, deals.exists(id))
        return DealImpact(activities.countOfDeal(id))
    }

    fun delete(id: Long, version: Long) {
        get(id)
        deals.delete(id, version)
    }

    /** Saves a deal that changed stage, and logs the change. */
    private fun saveMove(
        before: Deal,
        after: Deal,
    ) {
        deals.update(after, moved = true)
        activities.insert(
            Activity.ofStageChange(
                after.revision.updatedBy,
                before.id,
                before.stage,
                after.stage,
                happenedAt = after.updatedAt,
                loggedAt = time.now(),
            ),
        )
    }

    private fun checkRules(
        fields: DealFields,
        problems: Problems,
    ) {
        problems.checkRule("name", fields.name, ::blankProblem)
        problems.checkRule("name", fields.name, ::lengthProblem)
        problems.checkRule("value_cents", fields.valueCents, ::valueProblem)
        problems.checkRule("probability", fields.probability, ::probabilityProblem)
    }

    private fun checkLinks(
        fields: DealFields,
        problems: Problems,
    ) {
        problems.checkLink("organization_id", "organization", fields.organizationId, organizations::keep)
        problems.checkLink("contact_id", "contact", fields.contactId, contacts::keep)
    }
}
