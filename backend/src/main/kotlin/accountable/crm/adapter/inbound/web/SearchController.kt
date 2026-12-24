package accountable.crm.adapter.inbound.web

import accountable.crm.application.Search
import accountable.shared.adapter.inbound.web.Input
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController

@RestController
class SearchController(
    private val search: Search,
) {
    @GetMapping("/api/search")
    fun search(
        @RequestParam parameters: Map<String, String>,
    ): SearchResponse {
        val input = Input.ofQuery(parameters)
        val text = input.search()
        input.problems.throwIfAny()
        return SearchResponse(search.find(text))
    }
}
