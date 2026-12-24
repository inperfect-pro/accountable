package accountable.crm.adapter.inbound.web

import accountable.crm.application.Activities
import accountable.crm.application.ContactFilter
import accountable.crm.application.ContactSort
import accountable.crm.application.Contacts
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

private const val ID = "contact_id"

private val SORTS = ContactSort.entries.associateBy { it.name.lowercase() }

@RestController
@RequestMapping("/api/contacts")
class ContactController(
    private val contacts: Contacts,
    private val activities: Activities,
) {
    @GetMapping
    fun list(
        @RequestParam parameters: Map<String, String>,
    ): PageResponse<ContactResponse> {
        val input = Input.ofQuery(parameters)
        val listing = input.listing(SORTS, ContactSort.NAME)
        val filter =
            ContactFilter(
                status = input.value("status", contactStatus).or(null),
                organizationId = input.value("organization_id", anyId).or(null),
            )
        input.problems.throwIfAny()
        return contacts.list(listing, filter).toResponse(::ContactResponse)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @SignedIn person: Person,
        @RequestBody body: JsonNode,
    ): ContactResponse {
        val input = Input.ofBody(body)
        return ContactResponse(contacts.create(person, input.contactFields(), input.problems))
    }

    @GetMapping("/{id}")
    fun read(
        @PathVariable id: String,
    ) = ContactResponse(contacts.get(Input.onlyId(ID, id)))

    @PatchMapping("/{id}")
    fun update(
        @SignedIn person: Person,
        @PathVariable id: String,
        @RequestBody body: JsonNode,
    ): ContactResponse {
        val input = Input.ofBody(body)
        val contactId = input.pathId(ID, id)
        val fields = input.contactFields()
        return ContactResponse(contacts.update(person, input.version(), contactId, fields, input.problems))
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
        contacts.delete(recordId, version)
    }

    @GetMapping("/{id}/delete-impact")
    fun deleteImpact(
        @PathVariable id: String,
    ) = contacts.deleteImpact(Input.onlyId(ID, id))

    @GetMapping("/{id}/timeline")
    fun timeline(
        @PathVariable id: String,
    ) = activities.ofContact(Input.onlyId(ID, id)).map(::ActivityResponse)
}
