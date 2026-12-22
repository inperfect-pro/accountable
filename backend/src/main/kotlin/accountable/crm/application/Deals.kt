package accountable.crm.application

import accountable.crm.domain.Activity
import accountable.crm.domain.Deal
import accountable.crm.domain.Stage
import accountable.crm.domain.probabilityProblem
import accountable.crm.domain.topPosition
import accountable.crm.domain.valueProblem
import accountable.shared.application.Field
import accountable.shared.application.Listing
import accountable.shared.application.TimeSource
import accountable.shared.application.or
import accountable.shared.application.value
import accountable.shared.domain.Problems
import accountable.shared.domain.blankProblem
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
        fields: DealFields,
        problems: Problems = Problems(),
        at: Instant? = null,
    ): Deal {
        problems.checkGiven("name", fields.name)
        problems.checkGiven("value_cents", fields.valueCents)
        problems.checkGiven("close_date", fields.closeDate)
        check(fields, problems)
        problems.throwIfAny()
        val now = at ?: time.now()
        val stage = fields.stage.or(Stage.NEW)
        val deal =
            Deal(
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
        id: Long,
        fields: DealFields,
        problems: Problems = Problems(),
        at: Instant? = null,
    ): Deal {
        check(fields, problems)
        val current = problems.found(KIND, deals.find(id))
        problems.throwIfAny()
        val changed =
            current.copy(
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
        id: Long,
        stage: Stage,
        position: Double,
    ): Deal {
        val current = get(id)
        val placed = current.copy(position = position, updatedAt = time.now())
        if (stage == current.stage) {
            deals.update(placed)
        } else {
            saveMove(current, placed.movedTo(stage, probability = null, closeDate = null, time.today()))
        }
        return get(id)
    }

    fun deleteImpact(id: Long): DealImpact {
        mustExist(KIND, deals.exists(id))
        return DealImpact(activities.countOfDeal(id))
    }

    fun delete(id: Long) = mustExist(KIND, deals.delete(id))

    /** Saves a deal that changed stage, and logs the change. */
    private fun saveMove(
        before: Deal,
        after: Deal,
    ) {
        deals.update(after)
        activities.insert(
            Activity.ofStageChange(before.id, before.stage, after.stage, happenedAt = after.updatedAt, loggedAt = time.now()),
        )
    }

    private fun check(
        fields: DealFields,
        problems: Problems,
    ) {
        problems.checkRule("name", fields.name, ::blankProblem)
        problems.checkRule("value_cents", fields.valueCents, ::valueProblem)
        problems.checkRule("probability", fields.probability, ::probabilityProblem)
        problems.checkLink("organization_id", "organization", fields.organizationId, organizations::exists)
        problems.checkLink("contact_id", "contact", fields.contactId, contacts::exists)
    }
}
