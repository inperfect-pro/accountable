package accountable.crm.adapter.outbound.persistence

import accountable.crm.domain.ActivityType
import accountable.crm.domain.ContactStatus
import accountable.crm.domain.PROBABILITY
import accountable.crm.domain.Stage
import accountable.shared.adapter.outbound.persistence.ModuleTables
import accountable.shared.adapter.outbound.persistence.RecordTable
import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.ColumnType
import org.jetbrains.exposed.v1.core.ReferenceOption
import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.between
import org.jetbrains.exposed.v1.core.greaterEq
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.isNotNull
import org.jetbrains.exposed.v1.core.isNull
import org.jetbrains.exposed.v1.core.or
import org.jetbrains.exposed.v1.javatime.date
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/** Stores one of the [entries] of an enum as its key, such as "new" for a stage. */
private class ChoiceColumnType<E : Enum<E>>(
    entries: List<E>,
    private val key: (E) -> String,
) : ColumnType<E>() {
    private val byKey = entries.associateBy(key)

    override fun sqlType() = "VARCHAR"

    override fun valueFromDB(value: Any): E = byKey.getValue(value.toString())

    override fun notNullValueToDB(value: E): Any = key(value)

    override fun nonNullValueToString(value: E) = "'${key(value)}'"
}

private fun <E : Enum<E>> Table.choice(
    name: String,
    entries: List<E>,
    key: (E) -> String,
): Column<E> = registerColumn(name, ChoiceColumnType(entries, key))

internal object Organizations : RecordTable("organizations") {
    val name = text("name").index("ix_organizations_name")
    val website = text("website").nullable().index("ix_organizations_website")
    val industry = text("industry").nullable().index("ix_organizations_industry")
    val notes = text("notes").nullable()
}

internal object Contacts : RecordTable("contacts") {
    val name = text("name").index("ix_contacts_name")
    val email = text("email").nullable().index("ix_contacts_email")
    val phone = text("phone").nullable().index("ix_contacts_phone")
    val jobTitle = text("job_title").nullable().index("ix_contacts_job_title")
    val organizationId =
        long("organization_id")
            .references(Organizations.id, onDelete = ReferenceOption.SET_NULL)
            .nullable()
            .index("ix_contacts_organization_id")
    val status = choice("status", ContactStatus.entries) { it.key }.index("ix_contacts_status")

    init {
        check("contact_status") { status inList ContactStatus.entries }
    }
}

internal object Deals : RecordTable("deals") {
    val name = text("name").index("ix_deals_name")
    val organizationId =
        long("organization_id")
            .references(Organizations.id, onDelete = ReferenceOption.SET_NULL)
            .nullable()
            .index("ix_deals_organization_id")
    val contactId =
        long("contact_id")
            .references(Contacts.id, onDelete = ReferenceOption.SET_NULL)
            .nullable()
            .index("ix_deals_contact_id")
    val stage = choice("stage", Stage.entries) { it.key }.index("ix_deals_stage")
    val valueCents = long("value_cents").index("ix_deals_value_cents")
    val probability = integer("probability").index("ix_deals_probability")
    val closeDate = date("close_date").index("ix_deals_close_date")
    val position = double("position")

    init {
        check("deal_stage") { stage inList Stage.entries }
        check("deal_probability") { probability.between(PROBABILITY.first, PROBABILITY.last) }
        check("deal_value") { valueCents greaterEq 0L }
        index("ix_deals_stage_position", isUnique = false, stage, position)
    }
}

internal object Activities : RecordTable("activities") {
    val type = choice("type", ActivityType.entries) { it.key }
    val contactId =
        long("contact_id")
            .references(Contacts.id, onDelete = ReferenceOption.CASCADE)
            .nullable()
            .index("ix_activities_contact_id")
    val dealId =
        long("deal_id")
            .references(Deals.id, onDelete = ReferenceOption.CASCADE)
            .nullable()
            .index("ix_activities_deal_id")
    val description = text("description")
    val happenedAt = utcInstant("happened_at").index("ix_activities_happened_at")
    val followUpDate = date("follow_up_date").nullable()
    val done = bool("done")
    val fromStage = choice("from_stage", Stage.entries) { it.key }.nullable()
    val toStage = choice("to_stage", Stage.entries) { it.key }.nullable()

    init {
        check("activity_type") { type inList ActivityType.entries }
        check("activity_of_one_record") {
            (contactId.isNotNull() and dealId.isNull()) or (contactId.isNull() and dealId.isNotNull())
        }
        index("ix_activities_follow_up", isUnique = false, followUpDate, done)
    }
}

@Configuration
class CrmTables {
    @Bean
    fun crmModuleTables() = ModuleTables(Organizations, Contacts, Deals, Activities)
}
