package accountable.crm.adapter.inbound.web

import accountable.crm.application.Activities
import accountable.crm.application.OrganizationSort
import accountable.crm.application.Organizations
import accountable.shared.adapter.inbound.web.Input
import accountable.shared.adapter.inbound.web.SignedIn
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

private const val ID = "organization_id"

private val SORTS = OrganizationSort.entries.associateBy { it.name.lowercase() }

@RestController
@RequestMapping("/api/organizations")
class OrganizationController(
    private val organizations: Organizations,
    private val activities: Activities,
) {
    @GetMapping
    fun list(
        @RequestParam parameters: Map<String, String>,
    ): PageResponse<OrganizationResponse> {
        val input = Input.ofQuery(parameters)
        val listing = input.listing(SORTS, OrganizationSort.NAME)
        input.problems.throwIfAny()
        return organizations.list(listing).toResponse(::OrganizationResponse)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @SignedIn person: Person,
        @RequestBody body: JsonNode,
    ): OrganizationResponse {
        val input = Input.ofBody(body)
        return OrganizationResponse(organizations.create(person, input.organizationFields(), input.problems))
    }

    @GetMapping("/{id}")
    fun read(
        @PathVariable id: String,
    ) = OrganizationResponse(organizations.get(Input.onlyId(ID, id)))

    @PatchMapping("/{id}")
    fun update(
        @SignedIn person: Person,
        @PathVariable id: String,
        @RequestBody body: JsonNode,
    ): OrganizationResponse {
        val input = Input.ofBody(body)
        val organizationId = input.pathId(ID, id)
        val fields = input.organizationFields()
        return OrganizationResponse(organizations.update(person, input.version(), organizationId, fields, input.problems))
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
        organizations.delete(recordId, version)
    }

    @GetMapping("/{id}/delete-impact")
    fun deleteImpact(
        @PathVariable id: String,
    ) = organizations.deleteImpact(Input.onlyId(ID, id))

    @GetMapping("/{id}/timeline")
    fun timeline(
        @PathVariable id: String,
    ) = activities.ofOrganization(Input.onlyId(ID, id)).map(::ActivityResponse)
}
