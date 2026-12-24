package accountable.crm.adapter.inbound.web

import accountable.crm.application.Pipeline
import accountable.shared.adapter.inbound.web.Input
import accountable.shared.adapter.inbound.web.SignedIn
import accountable.shared.domain.Person
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import tools.jackson.databind.JsonNode

@RestController
@RequestMapping("/api")
class PipelineController(
    private val pipeline: Pipeline,
) {
    @GetMapping("/pipeline")
    fun board() = BoardResponse(pipeline.board())

    @PostMapping("/deals/{id}/move")
    fun move(
        @SignedIn person: Person,
        @PathVariable id: String,
        @RequestBody body: JsonNode,
    ): DealResponse {
        val input = Input.ofBody(body)
        val dealId = input.pathId("deal_id", id)
        return DealResponse(pipeline.move(person, input.version(), dealId, input.drop()))
    }
}
