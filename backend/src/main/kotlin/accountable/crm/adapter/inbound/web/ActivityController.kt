package accountable.crm.adapter.inbound.web

import accountable.crm.application.Activities
import accountable.shared.adapter.inbound.web.Input
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import tools.jackson.databind.JsonNode

private const val ID = "activity_id"

@RestController
@RequestMapping("/api/activities")
class ActivityController(
    private val activities: Activities,
) {
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @RequestBody body: JsonNode,
    ): ActivityResponse {
        val input = Input.ofBody(body)
        return ActivityResponse(activities.create(input.newActivityFields(), input.problems))
    }

    @PatchMapping("/{id}")
    fun update(
        @PathVariable id: String,
        @RequestBody body: JsonNode,
    ): ActivityResponse {
        val input = Input.ofBody(body)
        val activityId = input.pathId(ID, id)
        return ActivityResponse(activities.update(activityId, input.changedActivityFields(), input.problems))
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(
        @PathVariable id: String,
    ) = activities.delete(Input.onlyId(ID, id))
}
