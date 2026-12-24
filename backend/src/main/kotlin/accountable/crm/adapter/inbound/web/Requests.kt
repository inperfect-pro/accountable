package accountable.crm.adapter.inbound.web

import accountable.crm.application.ActivityFields
import accountable.crm.application.ContactFields
import accountable.crm.application.DealFields
import accountable.crm.application.Drop
import accountable.crm.application.OrganizationFields
import accountable.crm.domain.ActivityType
import accountable.crm.domain.ContactStatus
import accountable.crm.domain.Stage
import accountable.shared.adapter.inbound.web.Input
import accountable.shared.adapter.inbound.web.Parser
import accountable.shared.adapter.inbound.web.anyId
import accountable.shared.adapter.inbound.web.anyWhole
import accountable.shared.adapter.inbound.web.date
import accountable.shared.adapter.inbound.web.moment
import accountable.shared.adapter.inbound.web.oneOf
import accountable.shared.adapter.inbound.web.text
import accountable.shared.adapter.inbound.web.whole
import accountable.shared.adapter.inbound.web.yesNo
import accountable.shared.application.or
import accountable.shared.application.value

// What each request may send, and how it is written. The use cases check the values.

private val probability =
    Parser { node -> anyWhole.read(node)?.coerceIn(Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong())?.toInt() }
private val stage = oneOf(Stage.entries.associateBy { it.key })
private val activityType = oneOf(ActivityType.entries.associateBy { it.key })
val contactStatus = oneOf(ContactStatus.entries.associateBy { it.key })

fun Input.organizationFields() =
    OrganizationFields(
        name = value("name", text),
        website = optional("website", text),
        industry = optional("industry", text),
        notes = optional("notes", text),
    )

fun Input.contactFields() =
    ContactFields(
        name = value("name", text),
        email = optional("email", text),
        phone = optional("phone", text),
        jobTitle = optional("job_title", text),
        organizationId = optional("organization_id", anyId),
        status = value("status", contactStatus),
    )

fun Input.dealFields(isNew: Boolean) =
    DealFields(
        name = value("name", text),
        organizationId = optional("organization_id", anyId),
        contactId = optional("contact_id", anyId),
        stage = value("stage", stage),
        valueCents = value("value_cents", anyWhole),
        probability = if (isNew) optional("probability", probability) else value("probability", probability),
        closeDate = value("close_date", date),
    )

fun Input.newActivityFields() =
    activityFields(isNew = true).copy(
        contactId = optional("contact_id", anyId),
        dealId = optional("deal_id", anyId),
    )

fun Input.changedActivityFields() = activityFields(isNew = false)

private fun Input.activityFields(isNew: Boolean) =
    ActivityFields(
        type = value("type", activityType),
        description = value("description", text),
        happenedAt = if (isNew) optional("happened_at", moment) else value("happened_at", moment),
        followUpDate = optional("follow_up_date", date),
        done = value("done", yesNo),
    )

/** Where a card was dropped. `before_id` is the card above, and `after_id` the card below. */
fun Input.drop(): Drop {
    val stage = value("stage", stage, required = true)
    val beforeId = optional("before_id", anyId)
    val afterId = optional("after_id", anyId)
    problems.throwIfAny()
    return Drop(stage.value(), beforeId.or(null), afterId.or(null))
}

fun Input.version() = value("version", whole(1, Long.MAX_VALUE), required = true).or(0L)
