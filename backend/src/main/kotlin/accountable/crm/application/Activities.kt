package accountable.crm.application

import accountable.crm.domain.Activity
import accountable.crm.domain.ActivityType
import accountable.crm.domain.RecordKind
import accountable.crm.domain.RecordLink
import accountable.crm.domain.Revision
import accountable.crm.domain.loggedByHandProblem
import accountable.shared.application.Field
import accountable.shared.application.TimeSource
import accountable.shared.application.or
import accountable.shared.application.value
import accountable.shared.domain.Invalid
import accountable.shared.domain.Person
import accountable.shared.domain.Problems
import accountable.shared.domain.WHOLE_FORM
import accountable.shared.domain.blankProblem
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.time.LocalDate

private const val KIND = "activity"
private const val BY_THE_APP = "Stage changes can't be edited or deleted."

data class ActivityFields(
    val type: Field<ActivityType> = Field.LeftOut,
    /** Set when it is created, and not changed after that. */
    val contactId: Field<Long?> = Field.LeftOut,
    val dealId: Field<Long?> = Field.LeftOut,
    val description: Field<String> = Field.LeftOut,
    /** Null for now. */
    val happenedAt: Field<Instant?> = Field.LeftOut,
    val followUpDate: Field<LocalDate?> = Field.LeftOut,
    val done: Field<Boolean> = Field.LeftOut,
)

@Service
@Transactional
class Activities(
    private val activities: ActivityStore,
    private val organizations: OrganizationStore,
    private val contacts: ContactStore,
    private val deals: DealStore,
    private val time: TimeSource,
) {
    fun create(
        person: Person,
        fields: ActivityFields,
        problems: Problems = Problems(),
    ): Activity {
        problems.checkGiven("type", fields.type)
        problems.checkGiven("description", fields.description)
        checkRules(fields, problems)
        val record = recordOf(fields, problems)
        checkDone(fields.done.or(false), fields.followUpDate, null, problems)
        problems.throwIfAny()
        val now = time.now()
        val activity =
            Activity(
                revision = Revision(person),
                type = fields.type.value(),
                record = checkNotNull(record),
                description = fields.description.value(),
                happenedAt = fields.happenedAt.or(null) ?: now,
                followUpDate = fields.followUpDate.or(null),
                done = fields.done.or(false),
                createdAt = now,
                updatedAt = now,
            )
        return found(KIND, activities.find(activities.insert(activity)))
    }

    fun update(
        person: Person,
        version: Long,
        id: Long,
        fields: ActivityFields,
        problems: Problems,
    ): Activity {
        checkRules(fields, problems)
        val current = problems.found(KIND, activities.find(id))
        val followUpDate = fields.followUpDate.or(current.followUpDate)
        // Removing the follow-up date also removes "done".
        val done = fields.done.or(current.done && followUpDate != null)
        if (current.type == ActivityType.STAGE_CHANGE) {
            problems.add(WHOLE_FORM, BY_THE_APP)
        } else {
            checkDone(done, fields.followUpDate, current.followUpDate, problems)
        }
        problems.throwIfAny()
        activities.update(
            current.copy(
                revision = current.revision.changed(person, version),
                type = fields.type.or(current.type),
                description = fields.description.or(current.description),
                happenedAt = fields.happenedAt.or(null) ?: current.happenedAt,
                followUpDate = followUpDate,
                done = done,
                updatedAt = time.now(),
            ),
        )
        return found(KIND, activities.find(id))
    }

    fun get(id: Long) = found(KIND, activities.find(id))

    fun delete(id: Long, version: Long) {
        val current = found(KIND, activities.find(id))
        if (current.type == ActivityType.STAGE_CHANGE) throw Invalid(WHOLE_FORM, BY_THE_APP)
        activities.delete(id, version)
    }

    fun ofContact(contactId: Long): List<Activity> {
        mustExist("contact", contacts.exists(contactId))
        return activities.ofContact(contactId)
    }

    fun ofDeal(dealId: Long): List<Activity> {
        mustExist("deal", deals.exists(dealId))
        return activities.ofDeal(dealId)
    }

    fun ofOrganization(organizationId: Long): List<Activity> {
        mustExist("organization", organizations.exists(organizationId))
        return activities.ofOrganization(organizationId)
    }

    private fun checkRules(
        fields: ActivityFields,
        problems: Problems,
    ) {
        problems.checkRule("type", fields.type, ::loggedByHandProblem)
        problems.checkRule("description", fields.description, ::blankProblem)
    }

    /** The one contact or deal it belongs to, or null when there is a problem with it. */
    private fun recordOf(
        fields: ActivityFields,
        problems: Problems,
    ): RecordLink? {
        problems.checkLink("contact_id", "contact", fields.contactId, contacts::exists)
        problems.checkLink("deal_id", "deal", fields.dealId, deals::exists)
        if (fields.contactId == Field.Refused || fields.dealId == Field.Refused) return null
        val links =
            listOfNotNull(
                fields.contactId.or(null)?.let { RecordLink(RecordKind.CONTACT, it) },
                fields.dealId.or(null)?.let { RecordLink(RecordKind.DEAL, it) },
            )
        if (links.size != 1) problems.add(WHOLE_FORM, "Choose either a contact or a deal.")
        return links.singleOrNull()
    }

    private fun checkDone(
        done: Boolean,
        followUpDate: Field<LocalDate?>,
        current: LocalDate?,
        problems: Problems,
    ) {
        if (done && followUpDate != Field.Refused && followUpDate.or(current) == null) {
            problems.add("done", "Only a follow-up can be marked done.")
        }
    }
}
