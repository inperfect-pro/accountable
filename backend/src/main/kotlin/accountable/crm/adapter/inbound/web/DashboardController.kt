package accountable.crm.adapter.inbound.web

import accountable.crm.application.DashboardFigures
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

@RestController
class DashboardController(
    private val figures: DashboardFigures,
) {
    @GetMapping("/api/dashboard")
    fun dashboard() = DashboardResponse(figures.today())
}
