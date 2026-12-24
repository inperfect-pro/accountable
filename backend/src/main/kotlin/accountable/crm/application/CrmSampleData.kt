package accountable.crm.application

import accountable.shared.application.Field.Given
import accountable.shared.application.SampleData
import accountable.shared.application.SampleTeammates
import accountable.shared.application.TimeSource
import org.springframework.stereotype.Service
import java.time.Instant
import java.time.LocalTime

/** The everyday sample data. Dates are days before or after today, so it always looks current. */
@Service
class CrmSampleData(
    private val organizations: Organizations,
    private val contacts: Contacts,
    private val deals: Deals,
    private val activities: Activities,
    private val bulk: BulkStore,
    private val time: TimeSource,
) : SampleData {
    override fun load() {
        val organizationIds = loadOrganizations()
        val contactIds = loadContacts(organizationIds)
        // Each deal goes to the top of its column, so the last in the list is made first.
        val dealIds = SAMPLE_DEALS.reversed().associate { it.name to loadDeal(it, organizationIds, contactIds) }
        for (sample in SAMPLE_ACTIVITIES) loadActivity(sample, contactIds, dealIds)
    }

    override fun loadLarge() {
        val data = LargeData(time.today(), time.now(), time.zone)
        bulk.insertAll(data.organizations, data.contacts, data.deals, data.activities)
    }

    private fun loadOrganizations() =
        SAMPLE_ORGANIZATIONS.mapIndexed { number, sample ->
            val fields =
                OrganizationFields(
                    name = Given(sample.name),
                    industry = Given(sample.industry),
                    website = Given(sample.website),
                    notes = Given(sample.notes),
                )
            sample.name to organizations.create(teammate(number), fields).id
        }.toMap()

    private fun loadContacts(organizationIds: Map<String, Long>): Map<String, Long> {
        val domains = SAMPLE_ORGANIZATIONS.associate { it.name to it.website }
        return SAMPLE_CONTACTS
            .mapIndexed { number, sample ->
                val fields =
                    ContactFields(
                        name = Given(sample.name),
                        email = Given("${sample.name.substringBefore(' ').lowercase()}@${domains[sample.organization]}"),
                        phone = Given("(555) 01${number.toString().padStart(2, '0')}-${1000 + number * 137 % 9000}"),
                        jobTitle = Given(sample.jobTitle),
                        organizationId = Given(organizationIds.getValue(sample.organization)),
                        status = Given(sample.status),
                    )
                sample.name to contacts.create(teammate(number), fields).id
            }.toMap()
    }

    private fun loadDeal(
        sample: SampleDeal,
        organizationIds: Map<String, Long>,
        contactIds: Map<String, Long>,
    ): Long {
        val today = time.today()
        val created = sample.steps.first()
        val fields =
            DealFields(
                name = Given(sample.name),
                organizationId = Given(organizationIds.getValue(sample.organization)),
                contactId = Given(contactIds.getValue(sample.contact)),
                stage = Given(created.stage),
                valueCents = Given(sample.dollars * 100),
                closeDate = Given(today.plusDays(sample.closesInDays ?: -sample.steps.last().daysAgo)),
            )
        var deal = deals.create(teammate(SAMPLE_DEALS.indexOf(sample)), fields, at = moment(created.daysAgo, "09:30"))
        for (step in sample.steps.drop(1)) {
            deal = deals.update(deal.revision.createdBy, deal.revision.version, deal.id, stepTo(step), at = momentOf(step))
        }
        return deal.id
    }

    private fun stepTo(step: Step): DealFields {
        val stage = Given(step.stage)
        if (step.stage.isOpen) return DealFields(stage = stage)
        return DealFields(stage = stage, closeDate = Given(time.today().minusDays(step.daysAgo)))
    }

    private fun momentOf(step: Step) = moment(step.daysAgo, if (step.daysAgo == 0L) "10:42" else "14:05")

    private fun loadActivity(
        sample: SampleActivity,
        contactIds: Map<String, Long>,
        dealIds: Map<String, Long>,
    ) {
        val dealId = dealIds[sample.record]
        val contactId = if (dealId == null) contactIds.getValue(sample.record) else null
        activities.create(
            teammate(SAMPLE_ACTIVITIES.indexOf(sample)),
            ActivityFields(
                type = Given(sample.type),
                contactId = Given(contactId),
                dealId = Given(dealId),
                description = Given(sample.description),
                happenedAt = Given(moment(sample.daysAgo, sample.time)),
                followUpDate = Given(sample.followUpInDays?.let { time.today().plusDays(it) }),
                done = Given(sample.done),
            ),
        )
    }

    /** A local time on a day in the past, never later than now. */
    private fun moment(
        daysAgo: Long,
        at: String,
    ): Instant {
        val day = time.today().minusDays(daysAgo)
        return minOf(day.atTime(LocalTime.parse(at)).atZone(time.zone).toInstant(), time.now())
    }
}

internal fun teammate(index: Int) = SampleTeammates.all[index % SampleTeammates.all.size]
