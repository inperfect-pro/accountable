package accountable.crm.adapter.inbound.web

import accountable.crm.application.Dashboard
import accountable.crm.application.Found
import accountable.crm.application.Matches
import accountable.crm.application.SearchResults
import accountable.crm.domain.Activity
import accountable.crm.domain.Contact
import accountable.crm.domain.Deal
import accountable.crm.domain.FollowUps
import accountable.crm.domain.FunnelBand
import accountable.crm.domain.MonthFigures
import accountable.crm.domain.Organization
import accountable.crm.domain.RecordLink
import accountable.crm.domain.Stage
import accountable.crm.domain.Totals
import accountable.shared.application.Page
import com.fasterxml.jackson.annotation.JsonProperty

// The JSON the API sends, in snake case.

class PageResponse<T>(
    val items: List<T>,
    val total: Long,
    val page: Int,
    val pageSize: Int,
)

fun <T, R> Page<T>.toResponse(item: (T) -> R) = PageResponse(items.map(item), total, page, pageSize)

class OrganizationResponse(
    organization: Organization,
) {
    val id = organization.id
    val createdBy = organization.revision.createdBy.email
    val updatedBy = organization.revision.updatedBy.email
    val version = organization.revision.version
    val name = organization.name
    val website = organization.website
    val industry = organization.industry
    val notes = organization.notes
    val createdAt = organization.createdAt
    val updatedAt = organization.updatedAt
    val contactCount = organization.contactCount
    val openDealCount = organization.openDealCount
    val openValueCents = organization.openValueCents
}

class ContactResponse(
    contact: Contact,
) {
    val id = contact.id
    val createdBy = contact.revision.createdBy.email
    val updatedBy = contact.revision.updatedBy.email
    val version = contact.revision.version
    val name = contact.name
    val email = contact.email
    val phone = contact.phone
    val jobTitle = contact.jobTitle
    val organizationId = contact.organizationId
    val organizationName = contact.organizationName
    val status = contact.status.key
    val createdAt = contact.createdAt
    val updatedAt = contact.updatedAt
}

class DealResponse(
    deal: Deal,
) {
    val id = deal.id
    val createdBy = deal.revision.createdBy.email
    val updatedBy = deal.revision.updatedBy.email
    val version = deal.revision.version
    val name = deal.name
    val organizationId = deal.organizationId
    val organizationName = deal.organizationName
    val contactId = deal.contactId
    val contactName = deal.contactName
    val stage = deal.stage.key
    val valueCents = deal.valueCents
    val probability = deal.probability
    val expectedCents = deal.expectedCents
    val closeDate = deal.closeDate
    val position = deal.position
    val createdAt = deal.createdAt
    val updatedAt = deal.updatedAt
}

class FoundResponse(
    found: Found,
) {
    val id = found.id
    val name = found.name
    val organizationName = found.organizationName
    val stage = found.stage?.key
}

class MatchesResponse(
    matches: Matches,
) {
    val items = matches.items.map(::FoundResponse)
    val total = matches.total
}

class SearchResponse(
    results: SearchResults,
) {
    val organizations = MatchesResponse(results.organizations)
    val contacts = MatchesResponse(results.contacts)
    val deals = MatchesResponse(results.deals)
}

class ColumnResponse(
    stage: Stage,
    cards: List<Deal>,
) {
    val stage = stage.key
    val deals = cards.map(::DealResponse)
}

class BoardResponse(
    board: Map<Stage, List<Deal>>,
) {
    val columns = board.map { (stage, cards) -> ColumnResponse(stage, cards) }
}

/** The contact or deal an activity belongs to. */
class RecordResponse(
    record: RecordLink,
) {
    val kind = record.kind.key
    val id = record.id
    val name = record.name
    val organizationName = record.organizationName
}

class ActivityResponse(
    activity: Activity,
) {
    val id = activity.id
    val createdBy = activity.revision.createdBy.email
    val updatedBy = activity.revision.updatedBy.email
    val version = activity.revision.version
    val type = activity.type.key
    val contactId = activity.contactId
    val dealId = activity.dealId
    val record = RecordResponse(activity.record)
    val description = activity.description
    val happenedAt = activity.happenedAt
    val followUpDate = activity.followUpDate
    val done = activity.done
    val fromStage = activity.fromStage?.key
    val toStage = activity.toStage?.key
}

class StageTotalsResponse(
    stage: Stage,
    totals: Totals,
) {
    val stage = stage.key
    val count = totals.count
    val valueCents = totals.valueCents
    val expectedCents = totals.expectedCents
}

class MonthResponse(
    figures: MonthFigures,
) {
    val month = figures.month.toString()
    val revenueCents = figures.revenueCents
    val won = figures.won
    val lost = figures.lost
}

class FunnelBandResponse(
    band: FunnelBand,
) {
    val stage = band.stage.key
    val count = band.count
    val valueCents = band.valueCents
    val share = band.share
}

class FollowUpsResponse(
    followUps: FollowUps,
) {
    val overdue = followUps.overdue.map(::ActivityResponse)
    val today = followUps.today.map(::ActivityResponse)

    @get:JsonProperty("next_7_days")
    val next7Days = followUps.next7Days.map(::ActivityResponse)
}

class DashboardResponse(
    dashboard: Dashboard,
) {
    val open = dashboard.sales.open
    val stages = dashboard.sales.stages.map { (stage, totals) -> StageTotalsResponse(stage, totals) }
    val wonThisMonthCents = dashboard.sales.wonThisMonthCents
    val wonLastMonthCents = dashboard.sales.wonLastMonthCents

    @get:JsonProperty("won_90_days")
    val won90Days = dashboard.sales.won90Days

    @get:JsonProperty("lost_90_days")
    val lost90Days = dashboard.sales.lost90Days
    val winRate = dashboard.sales.winRate
    val months = dashboard.sales.months.map(::MonthResponse)
    val funnel = dashboard.sales.funnel.map(::FunnelBandResponse)
    val followUps = FollowUpsResponse(dashboard.followUps)
    val recent = dashboard.recent.map(::ActivityResponse)
}
