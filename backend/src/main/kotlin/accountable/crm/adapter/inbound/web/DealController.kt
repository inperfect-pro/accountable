package accountable.crm.adapter.inbound.web

import accountable.crm.application.Activities
import accountable.crm.application.DealFilter
import accountable.crm.application.DealSort
import accountable.crm.application.Deals
import accountable.shared.adapter.inbound.web.Input
import accountable.shared.adapter.inbound.web.SignedIn
import accountable.shared.adapter.inbound.web.anyId
import accountable.shared.application.or
import accountable.shared.domain.Person
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import tools.jackson.databind.JsonNode

private const val ID = "deal_id"

private val SORTS = DealSort.entries.associateBy { it.name.lowercase() }

@RestController
@RequestMapping("/api/deals")
class DealController(
    private val deals: Deals,
    private val activities: Activities,
) {
    @GetMapping
    fun list(
        @RequestParam parameters: Map<String, String>,
    ): PageResponse<DealResponse> {
        val input = Input.ofQuery(parameters)
        val listing = input.listing(SORTS, DealSort.CLOSE_DATE)
        val filter =
            DealFilter(
                organizationId = input.value("organization_id", anyId).or(null),
                contactId = input.value("contact_id", anyId).or(null),
            )
        input.problems.throwIfAny()
        return deals.list(listing, filter).toResponse(::DealResponse)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @SignedIn person: Person,
        @RequestBody body: JsonNode,
    ): DealResponse {
        val input = Input.ofBody(body)
        return DealResponse(deals.create(person, input.dealFields(isNew = true), input.problems))
    }

    @GetMapping("/{id}")
    fun read(
        @PathVariable id: String,
    ) = DealResponse(deals.get(Input.onlyId(ID, id)))

    @PatchMapping("/{id}")
    fun update(
        @SignedIn person: Person,
        @PathVariable id: String,
        @RequestBody body: JsonNode,
    ): DealResponse {
        val input = Input.ofBody(body)
        val dealId = input.pathId(ID, id)
        val fields = input.dealFields(isNew = false)
        return DealResponse(deals.update(person, input.version(), dealId, fields, input.problems))
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(
        @PathVariable id: String,
        @RequestParam parameters: Map<String, String>,
    ) {
        val input = Input.ofQuery(parameters)
        val recordId = input.pathId(ID, id)
        val version = input.version()
        input.problems.throwIfAny()
        deals.delete(recordId, version)
    }

    @GetMapping("/{id}/delete-impact")
    fun deleteImpact(
        @PathVariable id: String,
    ) = deals.deleteImpact(Input.onlyId(ID, id))

    @GetMapping("/{id}/timeline")
    fun timeline(
        @PathVariable id: String,
    ) = activities.ofDeal(Input.onlyId(ID, id)).map(::ActivityResponse)
}
