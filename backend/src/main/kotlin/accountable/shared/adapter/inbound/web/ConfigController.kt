package accountable.shared.adapter.inbound.web

import accountable.shared.application.SampleTeammates
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

class SignInSettings(val local: Boolean, val url: String, val key: String)

@RestController
class ConfigController(private val settings: SignInSettings) {
    @GetMapping("/config.json")
    fun config(): Map<String, Any> =
        if (settings.local) {
            mapOf("teammates" to SampleTeammates.all.map { it.email }, "password" to SAMPLE_PASSWORD)
        } else {
            mapOf("url" to settings.url, "key" to settings.key)
        }
}
