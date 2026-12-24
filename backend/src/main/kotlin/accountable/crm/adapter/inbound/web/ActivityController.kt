package accountable.crm.adapter.inbound.web

import accountable.crm.application.Activities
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

private const val ID = "activity_id"

@RestController
@RequestMapping("/api/activities")
class ActivityController(
    private val activities: Activities,
) {
    @GetMapping("/{id}")
    fun read(@PathVariable id: String) = ActivityResponse(activities.get(Input.onlyId(ID, id)))

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @SignedIn person: Person,
        @RequestBody body: JsonNode,
    ): ActivityResponse {
        val input = Input.ofBody(body)
        return ActivityResponse(activities.create(person, input.newActivityFields(), input.problems))
    }

    @PatchMapping("/{id}")
    fun update(
        @SignedIn person: Person,
        @PathVariable id: String,
        @RequestBody body: JsonNode,
    ): ActivityResponse {
        val input = Input.ofBody(body)
        val activityId = input.pathId(ID, id)
        return ActivityResponse(
            activities.update(person, input.version(), activityId, input.changedActivityFields(), input.problems),
        )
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
        activities.delete(recordId, version)
    }
}
