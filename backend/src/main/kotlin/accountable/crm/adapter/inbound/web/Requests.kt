package accountable.crm.adapter.inbound.web

import accountable.crm.application.ActivityFields
import accountable.crm.application.ContactFields
import accountable.crm.application.DealFields
import accountable.crm.application.Drop
import accountable.crm.application.OrganizationFields
import accountable.crm.domain.ActivityType
import accountable.crm.domain.ContactStatus
import accountable.crm.domain.MAX_VALUE_CENTS
import accountable.crm.domain.Stage
import accountable.shared.adapter.inbound.web.Input
import accountable.shared.adapter.inbound.web.Parser
import accountable.shared.adapter.inbound.web.Refusal
import accountable.shared.adapter.inbound.web.anyId
import accountable.shared.adapter.inbound.web.date
import accountable.shared.adapter.inbound.web.moment
import accountable.shared.adapter.inbound.web.oneOf
import accountable.shared.adapter.inbound.web.text
import accountable.shared.adapter.inbound.web.whole
import accountable.shared.adapter.inbound.web.yesNo
import accountable.shared.application.or
import accountable.shared.application.value

// What each request may send. When [isNew] is true, the record is being created: its required fields can't be
// left out. When it is changed, a field left out stays as it is.

private const val MAX_PROBABILITY = 100L

private val EMAIL = Regex("""(?U)[^\s@]+@[^\s@]+\.[^\s@]+""")

private val email =
    Parser { node ->
        text.read(node)?.also { if (!EMAIL.matches(it)) throw Refusal("Enter an email address like name@company.com.") }
    }

// Said in dollars: the form asks for dollars, not cents.
private val cents = whole(0, MAX_VALUE_CENTS, tooMuch = "Enter an amount up to $100,000,000,000.")
private val probability = Parser { node -> whole(0, MAX_PROBABILITY).read(node)?.toInt() }
private val stage = oneOf(Stage.entries.associateBy { it.key })
private val activityType = oneOf(ActivityType.BY_HAND.associateBy { it.key })
val contactStatus = oneOf(ContactStatus.entries.associateBy { it.key })

fun Input.organizationFields(isNew: Boolean) =
    OrganizationFields(
        name = value("name", text, required = isNew),
        website = optional("website", text),
        industry = optional("industry", text),
        notes = optional("notes", text),
    )

fun Input.contactFields(isNew: Boolean) =
    ContactFields(
        name = value("name", text, required = isNew),
        email = optional("email", email),
        phone = optional("phone", text),
        jobTitle = optional("job_title", text),
        organizationId = optional("organization_id", anyId),
        status = value("status", contactStatus),
    )

fun Input.dealFields(isNew: Boolean) =
    DealFields(
        name = value("name", text, required = isNew),
        organizationId = optional("organization_id", anyId),
        contactId = optional("contact_id", anyId),
        stage = value("stage", stage),
        valueCents = value("value_cents", cents, required = isNew),
        probability = if (isNew) optional("probability", probability) else value("probability", probability),
        closeDate = value("close_date", date, required = isNew),
    )

fun Input.newActivityFields() =
    activityFields(isNew = true).copy(
        contactId = optional("contact_id", anyId),
        dealId = optional("deal_id", anyId),
    )

fun Input.changedActivityFields() = activityFields(isNew = false)

private fun Input.activityFields(isNew: Boolean) =
    ActivityFields(
        type = value("type", activityType, required = isNew),
        description = value("description", text, required = isNew),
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
